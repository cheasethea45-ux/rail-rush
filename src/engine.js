// Core endless runner simulation, collision physics, and fair pattern spawner
import { LANE_WIDTH, TRAIN_HEIGHT, FAR_Z, WORLD_ZONE_LEN, WORLD_THEMES } from "./renderer.js?v=5";
import { getCharById, getBoardById } from "./catalog.js?v=5";

const GRAVITY = -46;
const JUMP_VEL = 15.8;
const SUPER_JUMP_VEL = 21.8;
const ROLL_DURATION = 0.62;
const LANE_SPEED = 17.5;
const BASE_SPEED = 21;
const MAX_SPEED = 42;
const SAVE_KEY = "rail_rush_save_v1";

const TRAIN_THEMES = ["blue", "red", "teal", "orange"];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function loadSave() {
  const defaults = {
    bestScore: 0,
    bankCoins: 0,
    unlockedChars: ["jake", "mia"],
    selectedChar: "jake",
    unlockedBoards: ["mint", "ski"],
    selectedBoard: "mint",
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const unlockedChars = Array.isArray(parsed.unlockedChars)
      ? Array.from(new Set(["jake", "mia", ...parsed.unlockedChars]))
      : defaults.unlockedChars;
    const unlockedBoards = Array.isArray(parsed.unlockedBoards)
      ? Array.from(new Set(["mint", "ski", ...parsed.unlockedBoards]))
      : defaults.unlockedBoards;
    const selectedChar = unlockedChars.includes(parsed.selectedChar) ? parsed.selectedChar : "jake";
    const selectedBoard = unlockedBoards.includes(parsed.selectedBoard) ? parsed.selectedBoard : "mint";
    return {
      bestScore: Number(parsed.bestScore) || 0,
      bankCoins: Number(parsed.bankCoins) || 0,
      unlockedChars,
      selectedChar,
      unlockedBoards,
      selectedBoard,
    };
  } catch {
    return defaults;
  }
}

function writeSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export class GameEngine {
  constructor(sound, onEvent) {
    this.sound = sound;
    this.onEvent = onEvent || (() => {});
    const save = loadSave();
    this.bestScore = save.bestScore;
    this.bankCoins = save.bankCoins;
    this.unlockedChars = save.unlockedChars;
    this.selectedChar = save.selectedChar;
    this.unlockedBoards = save.unlockedBoards;
    this.selectedBoard = save.selectedBoard;
    this.previewBoard = false;

    this.mode = "menu"; // menu | playing | paused | gameover
    this.time = 0;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.speed = BASE_SPEED;
    this.shake = 0;
    this.flashAlpha = 0;
    this.powerFlash = 0;
    this.nextSpawnZ = 28;
    this.lastPatternIdx = -1;
    this.currentZoneIdx = 0;
    this.newBest = false;
    this.crashReason = "Caught by the inspector";
    this.boardCount = 3;

    this.obstacles = [];
    this.coinList = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];

    this.player = this._createPlayer();
    this.guard = { x: 0, dist: 2.2, closeTimer: 0 };

    // Populate a lively sunny preview scene right away
    this._seedMenuWorld();
  }

  _createPlayer() {
    return {
      lane: 0,
      targetLane: 0,
      x: 0,
      vx: 0,
      y: 0,
      vy: 0,
      supportY: 0,
      runPhase: 0,
      stepIdx: 0,
      squash: 0, // >0 stretches on jump takeoff, <0 squashes on landing
      rollTimer: 0,
      coyoteTimer: 0,
      jumpBuffer: 0,
      invulnTimer: 0,
      magnetTimer: 0,
      sneakersTimer: 0,
      multiplierTimer: 0,
      jetpackTimer: 0,
      hoverboardTimer: 0,
      charId: this.selectedChar || "jake",
      boardId: this.selectedBoard || "mint",
    };
  }

  _persist() {
    writeSave({
      bestScore: this.bestScore,
      bankCoins: this.bankCoins,
      unlockedChars: this.unlockedChars,
      selectedChar: this.selectedChar,
      unlockedBoards: this.unlockedBoards,
      selectedBoard: this.selectedBoard,
    });
  }

  setPreviewBoard(on) {
    this.previewBoard = Boolean(on);
  }

  selectOrBuyChar(id) {
    const ch = getCharById(id);
    if (!ch) return false;
    if (this.unlockedChars.includes(ch.id)) {
      this.selectedChar = ch.id;
      this.player.charId = ch.id;
      this._persist();
      this.sound.playClick();
      this.onEvent("hud");
      return true;
    }
    if (this.bankCoins < ch.cost) return false;
    this.bankCoins -= ch.cost;
    this.unlockedChars.push(ch.id);
    this.selectedChar = ch.id;
    this.player.charId = ch.id;
    this._persist();
    this.sound.playPowerup();
    this.onEvent("hud");
    return true;
  }

  selectOrBuyBoard(id) {
    const b = getBoardById(id);
    if (!b) return false;
    if (this.unlockedBoards.includes(b.id)) {
      this.selectedBoard = b.id;
      this.player.boardId = b.id;
      this._persist();
      this.sound.playBoardOn();
      this.onEvent("hud");
      return true;
    }
    if (this.bankCoins < b.cost) return false;
    this.bankCoins -= b.cost;
    this.unlockedBoards.push(b.id);
    this.selectedBoard = b.id;
    this.player.boardId = b.id;
    this._persist();
    this.sound.playPowerup();
    this.onEvent("hud");
    return true;
  }

  _seedMenuWorld() {
    this.obstacles = [
      { id: 1, type: "train", lane: -1, zStart: 20, zEnd: 38, moving: false, theme: "blue", speed: 0, horned: true },
      { id: 2, type: "train", lane: 1, zStart: 30, zEnd: 48, moving: false, theme: "red", speed: 0, horned: true },
      { id: 3, type: "ramp", lane: 0, zStart: 42, zEnd: 48.5, moving: false },
      { id: 4, type: "train", lane: 0, zStart: 48.5, zEnd: 66, moving: false, theme: "teal", speed: 0, horned: true },
    ];
    this.coinList = [];
    this._addCoinLine(0, 10, 32, 0.9, 6);
    this._addCoinLine(0, 50, 64, TRAIN_HEIGHT + 0.95, 5);
    this.powerups = [];
    this.particles = [];
    this.popups = [];
  }

  getRenderState() {
    return {
      mode: this.mode,
      player: this.player,
      guard: this.guard,
      obstacles: this.obstacles,
      coins: this.coinList,
      powerups: this.powerups,
      particles: this.particles,
      popups: this.popups,
      time: this.time,
      distance: this.distance,
      speed: this.speed,
      shake: this.shake,
      flashAlpha: this.flashAlpha,
      powerFlash: this.powerFlash,
      previewBoard: this.previewBoard,
    };
  }

  startGame() {
    this.mode = "playing";
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.speed = BASE_SPEED;
    this.shake = 0;
    this.flashAlpha = 0;
    this.powerFlash = 0;
    this.newBest = false;
    this.boardCount = 3;
    this.currentZoneIdx = 0;
    this.obstacles = [];
    this.coinList = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.player = this._createPlayer();
    this.guard = { x: 0, dist: 2.3, closeTimer: 5.5 };
    this.nextSpawnZ = 40;
    this._addCoinLine(0, 12, 32, 0.9, 6);
    // Queue first pattern with comfortable lead-in room
    this._spawnPattern(this.nextSpawnZ);
    this.sound.unlock();
    this.sound.playClick();
    this.sound.startMusic();
    this.onEvent("state");
  }

  togglePause() {
    if (this.mode === "playing") {
      this.mode = "paused";
      this.sound.stopMusic();
      this.onEvent("state");
    } else if (this.mode === "paused") {
      this.mode = "playing";
      this.sound.startMusic();
      this.onEvent("state");
    }
  }

  goHome() {
    this.mode = "menu";
    this.sound.stopMusic();
    this.player = this._createPlayer();
    this._seedMenuWorld();
    this.onEvent("state");
  }

  // Player Actions
  moveLane(dir) {
    if (this.mode !== "playing") return;
    const p = this.player;
    const next = Math.max(-1, Math.min(1, p.targetLane + dir));
    if (next === p.targetLane) {
      // Gentle wall bump feedback if already at edge
      this.shake = Math.max(this.shake, 0.16);
      return;
    }
    p.targetLane = next;
    p.lane = next;
    this.sound.playLane();
  }

  jump() {
    if (this.mode !== "playing") return;
    const p = this.player;
    if (p.jetpackTimer > 0) return;
    p.jumpBuffer = 0.14;
    if (p.rollTimer > 0) p.rollTimer = 0;
  }

  roll() {
    if (this.mode !== "playing") return;
    const p = this.player;
    if (p.jetpackTimer > 0) return;
    if (p.y > p.supportY + 0.15) {
      // Fast-fall slam straight into a roll
      p.vy = -34;
    }
    p.rollTimer = ROLL_DURATION;
    this.sound.playRoll();
    this._burst(p.x, p.y + 0.3, 0, "#ffe8cc", 6, 3.2);
  }

  activateBoard() {
    if (this.mode !== "playing") return;
    const p = this.player;
    if (p.hoverboardTimer > 0 || this.boardCount <= 0) return;
    const board = getBoardById(p.boardId);
    this.boardCount--;
    p.hoverboardTimer = board.duration || 28;
    p.hoverboardMax = p.hoverboardTimer;
    this.powerFlash = 0.65;
    this.sound.playBoardOn();
    this._popup(p.x, p.y + 2.4, 0, `${board.skillLabel}!`, board.accent || "#38d9a9", 1.22);
    this._burst(p.x, p.y + 0.4, 0, board.trailColor || "#38d9a9", 20, 6.2);
    this.onEvent("hud");
  }

  update(dt) {
    this.time += dt;

    if (this.mode === "menu") {
      // Gentle living track scroll & lively jog cycle in menu background
      const menuSpeed = 12;
      this.distance += menuSpeed * dt;
      this.player.runPhase += dt * 11.5;
      for (const ob of this.obstacles) {
        ob.zStart -= menuSpeed * dt;
        ob.zEnd -= menuSpeed * dt;
      }
      for (const c of this.coinList) c.z -= menuSpeed * dt;
      if (this.obstacles.length && this.obstacles[0].zEnd < -4) {
        this._seedMenuWorld();
      }
      return;
    }

    if (this.mode !== "playing") return;

    const p = this.player;
    const activeBoard = p.hoverboardTimer > 0 ? getBoardById(p.boardId) : null;

    // Gradually ramp up speed for exhilarating yet forgiving flow
    const targetSpeed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.0085);
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 1.3);
    const boardSpeedMult = activeBoard ? (activeBoard.speedMult || 1) : 1;
    const effectiveSpeed =
      p.jetpackTimer > 0
        ? Math.min(MAX_SPEED + 10, this.speed * 1.28)
        : Math.min(MAX_SPEED + 10, this.speed * boardSpeedMult);

    const dz = effectiveSpeed * dt;
    this.distance += dz;

    // Live snow-spray / golden / electric / neon wake particles while riding a board/skis!
    if (activeBoard && Math.random() < (activeBoard.shape === "ski" ? 0.72 : 0.42)) {
      const side = (Math.random() < 0.5 ? -1 : 1) * (activeBoard.shape === "ski" ? 0.28 : 0.36);
      this.particles.push({
        x: p.x + side + (Math.random() - 0.5) * 0.16,
        y: p.y + 0.12,
        z: -0.15,
        vx: side * (1.2 + Math.random() * 1.4),
        vy: 0.9 + Math.random() * 1.8,
        vz: -2.2 - Math.random() * 1.5,
        size: activeBoard.shape === "ski" ? 0.12 : 0.095,
        color: activeBoard.trailColor || "#38d9a9",
        life: 0.34,
        maxLife: 0.34,
      });
    }

    // Announce background theme transitions (Sunny -> Sunset -> Neon Night -> Morning Dawn)
    const zoneIdx = Math.floor(this.distance / WORLD_ZONE_LEN) % WORLD_THEMES.length;
    if (zoneIdx !== this.currentZoneIdx) {
      this.currentZoneIdx = zoneIdx;
      const th = WORLD_THEMES[zoneIdx];
      this.sound.playZoneChange?.();
      this._popup(p.x, p.y + 2.8, 0, `${th.name}!`, th.sunGlow, 1.25);
    }

    // Speed-synced running gait cycle + subtle footstep dust puffs on ground contact
    const prevStep = Math.floor(p.runPhase / Math.PI);
    p.runPhase += effectiveSpeed * dt * 0.6;
    const nextStep = Math.floor(p.runPhase / Math.PI);
    if (nextStep !== prevStep && p.y <= p.supportY + 0.1 && p.rollTimer <= 0 && p.jetpackTimer <= 0 && p.hoverboardTimer <= 0) {
      const footSide = nextStep % 2 === 0 ? -0.22 : 0.22;
      this._burst(p.x + footSide, p.supportY + 0.04, -0.15, "#e9ecef", 2, 1.45);
    }
    p.squash *= Math.max(0, 1 - dt * 12);

    const hasBoardDouble = Boolean(activeBoard && activeBoard.doubleScore);
    const mult = p.multiplierTimer > 0 || hasBoardDouble ? 2 : 1;
    this.score += dz * 1.4 * mult;

    // Decay screen FX & timers
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
    this.powerFlash = Math.max(0, this.powerFlash - dt * 2.2);
    p.rollTimer = Math.max(0, p.rollTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    p.magnetTimer = Math.max(0, p.magnetTimer - dt);
    p.sneakersTimer = Math.max(0, p.sneakersTimer - dt);
    p.multiplierTimer = Math.max(0, p.multiplierTimer - dt);
    p.hoverboardTimer = Math.max(0, p.hoverboardTimer - dt);

    // Jetpack flight overrides vertical physics
    const wasJet = p.jetpackTimer > 0;
    if (wasJet) {
      p.jetpackTimer = Math.max(0, p.jetpackTimer - dt);
      const targetY = TRAIN_HEIGHT + 3.0;
      p.y += (targetY - p.y) * Math.min(1, dt * 6);
      p.vy = 0;
      if (p.jetpackTimer === 0) {
        p.vy = 2;
      }
    }

    // Horizontal lane interpolation
    const desiredX = p.targetLane * LANE_WIDTH;
    const dx = desiredX - p.x;
    p.vx = dx * LANE_SPEED;
    if (Math.abs(dx) < 0.03) {
      p.x = desiredX;
      p.vx = 0;
    } else {
      p.x += Math.sign(dx) * Math.min(Math.abs(dx), LANE_SPEED * dt * (1 + Math.abs(dx) * 0.45));
    }

    // Advance obstacles, coins, powerups
    for (const ob of this.obstacles) {
      const moveExtra = ob.moving ? ob.speed * dt : 0;
      ob.zStart -= dz + moveExtra;
      ob.zEnd -= dz + moveExtra;
      if (ob.moving && !ob.horned && ob.zStart < 54 && ob.zStart > 10) {
        ob.horned = true;
        this.sound.playHorn();
      }
    }
    this.obstacles = this.obstacles.filter((ob) => ob.zEnd > -10);

    for (const c of this.coinList) {
      c.z -= dz;
      // Magnet (or Surf/Wing board skill!) pulls nearby coins right into player's chest
      const hasMagnet = p.magnetTimer > 0 || Boolean(activeBoard && activeBoard.magnet);
      if (!c.collected && hasMagnet && c.z < 20 && c.z > -2) {
        const dcx = p.x - c.x;
        const dcy = p.y + 1.0 - c.y;
        const dcz = -c.z;
        const dist = Math.hypot(dcx, dcy, dcz);
        if (dist < 14) {
          const pull = Math.min(1, dt * 15);
          c.x += dcx * pull;
          c.y += dcy * pull;
          c.z += dcz * pull;
        }
      }
    }
    this.coinList = this.coinList.filter((c) => !c.collected && c.z > -6);

    for (const pu of this.powerups) {
      pu.z -= dz;
    }
    this.powerups = this.powerups.filter((pu) => !pu.collected && pu.z > -6);

    // Spawn upcoming world patterns
    this.nextSpawnZ -= dz;
    while (this.nextSpawnZ < FAR_Z + 12) {
      this._spawnPattern(this.nextSpawnZ);
    }

    // Compute ground/ramp/train-roof support under player
    p.supportY = this._computeSupportY(p.x);

    // Vertical physics (gravity, coyote time, buffered jump)
    if (!wasJet) {
      if (p.y <= p.supportY + 0.08 && p.vy <= 0.1) {
        if (p.vy < -10) {
          this.sound.playLand();
          p.squash = -0.32;
          this._burst(p.x, p.supportY + 0.05, 0, "#e9ecef", 6, 2.8);
        }
        p.y = p.supportY;
        p.vy = 0;
        p.coyoteTimer = 0.09;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
        const superJump = p.sneakersTimer > 0 || Boolean(activeBoard && activeBoard.superJump);
        p.vy = superJump ? SUPER_JUMP_VEL : JUMP_VEL;
        p.y += 0.08;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.squash = 0.34;
        this.sound.playJump(superJump);
        const burstCol = activeBoard && activeBoard.shape === "ski" ? "#a5d8ff" : superJump ? "#38d9a9" : "#fff3bf";
        this._burst(p.x, p.supportY + 0.05, 0, burstCol, 8, 3.4);
      }

      if (p.y > p.supportY || p.vy > 0) {
        // Cyber Wing board grants floaty low-gravity glide when falling!
        const gravScale = activeBoard && activeBoard.glide && p.vy < 0 ? 0.45 : 1.0;
        p.vy += GRAVITY * gravScale * dt;
        p.y += p.vy * dt;
        if (p.y < p.supportY) {
          p.y = p.supportY;
          p.vy = 0;
        }
      }
    }

    // Guard chase spacing
    this.guard.x += (p.x - this.guard.x) * Math.min(1, dt * 8);
    if (this.guard.closeTimer > 0) {
      this.guard.closeTimer = Math.max(0, this.guard.closeTimer - dt);
      this.guard.dist += (2.15 - this.guard.dist) * Math.min(1, dt * 5);
    } else {
      this.guard.dist += (5.8 - this.guard.dist) * Math.min(1, dt * 2.2);
    }

    // Check pickups & collisions
    this._checkPickups();
    if (!wasJet) {
      this._checkCollisions();
    }

    // Update particles & popups
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vy -= 14 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const pop of this.popups) {
      pop.y += dt * 1.9;
      pop.life -= dt;
    }
    this.popups = this.popups.filter((pop) => pop.life > 0);
  }

  _computeSupportY(x) {
    let best = 0;
    for (const ob of this.obstacles) {
      const cx = ob.lane * LANE_WIDTH;
      if (Math.abs(x - cx) > 1.18) continue;
      if (ob.zStart <= 0.45 && ob.zEnd >= -0.45) {
        if (ob.type === "train") {
          // Only land on train roof when player is already near/above roof height
          if (this.player.y >= TRAIN_HEIGHT - 0.72) {
            best = Math.max(best, TRAIN_HEIGHT);
          }
        } else if (ob.type === "ramp") {
          const t = Math.max(0, Math.min(1, (0 - ob.zStart) / (ob.zEnd - ob.zStart)));
          const ry = t * TRAIN_HEIGHT;
          if (this.player.y >= ry - 0.75) {
            best = Math.max(best, ry);
          }
        }
      }
    }
    return best;
  }

  _checkPickups() {
    const p = this.player;
    const grabY = p.rollTimer > 0 ? p.y + 0.55 : p.y + 1.05;

    for (const c of this.coinList) {
      if (c.collected) continue;
      if (Math.abs(c.z) < 1.15 && Math.abs(c.x - p.x) < 1.18 && Math.abs(c.y - grabY) < 1.25) {
        c.collected = true;
        this.coins++;
        const coinBoard = p.hoverboardTimer > 0 ? getBoardById(p.boardId) : null;
        this.score += 10 * (p.multiplierTimer > 0 || (coinBoard && coinBoard.doubleScore) ? 2 : 1);
        this.sound.playCoin();
        this._burst(c.x, c.y, 0.2, "#ffd43b", 5, 3.6);
      }
    }

    for (const pu of this.powerups) {
      if (pu.collected) continue;
      if (Math.abs(pu.z) < 1.35 && Math.abs(pu.x - p.x) < 1.3 && Math.abs(pu.y - grabY) < 1.45) {
        pu.collected = true;
        this._applyPowerup(pu.kind, pu.x, pu.y);
      }
    }
  }

  _applyPowerup(kind, x, y) {
    const p = this.player;
    this.powerFlash = 0.55;
    this.sound.playPowerup();
    if (kind === "magnet") {
      p.magnetTimer = 11;
      this._popup(x, y + 0.9, 0, "MAGNET!", "#ff8787", 1.1);
    } else if (kind === "sneakers") {
      p.sneakersTimer = 11;
      this._popup(x, y + 0.9, 0, "SUPER JUMP!", "#38d9a9", 1.1);
    } else if (kind === "multiplier") {
      p.multiplierTimer = 12;
      this._popup(x, y + 0.9, 0, "2× SCORE!", "#ffd43b", 1.15);
    } else if (kind === "jetpack") {
      p.jetpackTimer = 6.2;
      this._spawnSkyCoins();
      this._popup(x, y + 1.0, 0, "JETPACK!", "#74c0fc", 1.25);
    } else if (kind === "board") {
      this.boardCount++;
      this._popup(x, y + 0.9, 0, "+1 BOARD!", "#d0bfff", 1.1);
    }
    this._burst(x, y, 0.2, "#fff3bf", 14, 5.2);
    this.onEvent("hud");
  }

  _checkCollisions() {
    const p = this.player;
    const isRolling = p.rollTimer > 0;
    const pTop = isRolling ? p.y + 0.95 : p.y + 1.85;
    const pBot = p.y;

    for (const ob of this.obstacles) {
      if (ob.type === "ramp") continue;
      if (ob.zStart > 0.52 || ob.zEnd < -0.52) continue;

      const cx = ob.lane * LANE_WIDTH;
      const latDist = Math.abs(p.x - cx);

      if (ob.type === "train") {
        // Already running safely on top of the train
        if (pBot >= TRAIN_HEIGHT - 0.65) continue;

        if (latDist < 1.14) {
          // Head-on hit right at the front of the train
          if (ob.zStart > -1.35) {
            this._handleHit(ob, "train", true);
            return;
          }
          // Side-scrape while switching into a train lane: bounce player back out + stumble!
          const pushDir = p.x >= cx ? 1 : -1;
          const safeLane = Math.max(-1, Math.min(1, ob.lane + pushDir));
          p.targetLane = safeLane;
          p.lane = safeLane;
          p.x = cx + pushDir * 1.48;
          this._handleHit(ob, "train side", false);
          return;
        }
      } else if (ob.type === "low") {
        if (latDist < 1.05 && pBot < 1.02) {
          this._handleHit(ob, "barrier", true);
          return;
        }
      } else if (ob.type === "high") {
        if (latDist < 1.08 && pTop > 1.24 && pBot < 2.2) {
          this._handleHit(ob, "overhead sign", true);
          return;
        }
      } else if (ob.type === "full") {
        if (latDist < 1.05 && pBot < 2.1) {
          this._handleHit(ob, "barricade", true);
          return;
        }
      }
    }
  }

  _handleHit(ob, source, hardHit) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    // Hoverboard absorbs any crash and clears nearby threats (wider clear for Mint Glide!)
    if (p.hoverboardTimer > 0) {
      const board = getBoardById(p.boardId);
      const clearDist = board.saveClearDist || 14;
      p.hoverboardTimer = 0;
      p.invulnTimer = 1.4;
      this.shake = 0.7;
      this.flashAlpha = 0.5;
      this.sound.playBoardBreak();
      this._burst(p.x, p.y + 0.8, 0.5, board.trailColor || "#38d9a9", 24, 7.5);
      this._popup(p.x, p.y + 2.4, 0, "SAVED!", board.trailColor || "#38d9a9", 1.25);
      // Clear obstacles in immediate radius so player resumes cleanly
      this.obstacles = this.obstacles.filter((o) => o.zEnd < -2 || o.zStart > clearDist);
      this.onEvent("hud");
      return;
    }

    // Side-scrape stumble gives a warning and brings guard right behind you
    if (!hardHit) {
      if (this.guard.closeTimer > 0.4) {
        this._gameOver("Busted after stumbling!");
        return;
      }
      this.guard.closeTimer = 7.5;
      this.guard.dist = 1.85;
      p.invulnTimer = 0.9;
      this.shake = 0.55;
      this.flashAlpha = 0.55;
      this.sound.playStumble();
      this._popup(p.x, p.y + 2.3, 0, "STUMBLE!", "#ffa94d", 1.15);
      this._burst(p.x, p.y + 1.0, 0, "#ffd43b", 10, 4.5);
      return;
    }

    this._gameOver(
      source === "train"
        ? "Crashed into a temple block / river raft!"
        : source === "overhead sign"
          ? "Bonked a hanging Ta Prohm branch!"
          : "Tripped over a mossy jungle log!"
    );
  }

  _gameOver(reason) {
    this.mode = "gameover";
    this.crashReason = reason;
    this.shake = 1.0;
    this.flashAlpha = 0.95;
    this.guard.dist = 0.95;
    this.sound.stopMusic();
    this.sound.playCrash();
    this._burst(this.player.x, this.player.y + 1.0, 0, "#ff6b6b", 26, 7);

    const finalScore = Math.floor(this.score);
    this.newBest = finalScore > this.bestScore;
    if (this.newBest) this.bestScore = finalScore;
    this.bankCoins += this.coins;
    this._persist();
    this.onEvent("state");
  }

  // Spacious, fair set-piece pattern spawner (less cluttered, always clear lanes + breathing gaps)
  _spawnPattern(z) {
    const lanes = [-1, 0, 1];
    const difficulty = Math.min(1, this.distance / 1600);
    // Keep early runs lighter by unlocking denser sets only after ~250m
    const pool = this.distance < 250 ? [0, 1, 2, 3, 4, 6] : [0, 1, 2, 3, 4, 5, 6];
    let idx = pick(pool);
    if (idx === this.lastPatternIdx) {
      idx = pool[(pool.indexOf(idx) + 1) % pool.length];
    }
    this.lastPatternIdx = idx;

    let length = 22;
    const breathingGap = 15 - difficulty * 5.5;

    if (idx === 0) {
      // Single clean jump barrier with rewarding coin arc + open side coin line
      const jumpLane = pick(lanes);
      const freeLanes = lanes.filter((l) => l !== jumpLane);
      this.obstacles.push({ type: "low", lane: jumpLane, zStart: z + 4, zEnd: z + 4.6, moving: false });
      this._addCoinArc(jumpLane, z + 4.3, 5, 0.9, 2.7, 5);
      this._addCoinLine(pick(freeLanes), z + 1, z + 13, 0.9, 4);
      if (difficulty > 0.45 && Math.random() < 0.45) {
        const other = pick(freeLanes);
        this.obstacles.push({ type: "high", lane: other, zStart: z + 13, zEnd: z + 13.6, moving: false });
        this._addCoinLine(other, z + 11, z + 15, 0.52, 3);
      }
      length = 20;
    } else if (idx === 1) {
      // Single parked train with climbable ramp + rooftop coin trail (2 other lanes wide open early!)
      const rLane = pick(lanes);
      const otherLanes = lanes.filter((l) => l !== rLane);
      const trainLen = 15;
      this.obstacles.push({ type: "ramp", lane: rLane, zStart: z, zEnd: z + 6.5, moving: false });
      this.obstacles.push({
        type: "train",
        lane: rLane,
        zStart: z + 6.5,
        zEnd: z + 6.5 + trainLen,
        moving: false,
        theme: pick(TRAIN_THEMES),
        speed: 0,
        horned: true,
      });
      this._addCoinLine(rLane, z + 7.5, z + 6.5 + trainLen - 1, TRAIN_HEIGHT + 0.92, 5);
      const coinLane = pick(otherLanes);
      this._addCoinLine(coinLane, z + 3, z + 17, 0.9, 5);
      // Only add a side barrier once player has warmed up
      if (this.distance > 350 && Math.random() < 0.45) {
        const side = otherLanes.find((l) => l !== coinLane);
        this.obstacles.push({
          type: Math.random() < 0.5 ? "low" : "high",
          lane: side,
          zStart: z + 11,
          zEnd: z + 11.6,
          moving: false,
        });
      }
      length = 26;
    } else if (idx === 2) {
      // Friendly 2-lane hurdle (one jump + one roll, third lane completely open)
      const jumpLane = pick(lanes);
      const rest = lanes.filter((l) => l !== jumpLane);
      const rollLane = pick(rest);
      const openLane = rest.find((l) => l !== rollLane);

      this.obstacles.push({ type: "low", lane: jumpLane, zStart: z + 5, zEnd: z + 5.6, moving: false });
      this._addCoinArc(jumpLane, z + 5.3, 4.5, 0.9, 2.7, 5);
      this.obstacles.push({ type: "high", lane: rollLane, zStart: z + 5, zEnd: z + 5.6, moving: false });
      this._addCoinLine(rollLane, z + 2.5, z + 8, 0.52, 4);
      this._addCoinLine(openLane, z + 2, z + 14, 0.9, 4);
      length = 22;
    } else if (idx === 3) {
      // Single oncoming express train with bright headlights & horn (both side lanes open early!)
      const mLane = pick(lanes);
      const sideLanes = lanes.filter((l) => l !== mLane);
      this.obstacles.push({
        type: "train",
        lane: mLane,
        zStart: z + 22,
        zEnd: z + 38,
        moving: true,
        theme: pick(["red", "orange"]),
        speed: 9 + difficulty * 6,
        horned: false,
      });
      const safeCoinLane = pick(sideLanes);
      this._addCoinLine(safeCoinLane, z + 4, z + 18, 0.9, 5);
      if (this.distance > 450 && Math.random() < 0.45) {
        const other = sideLanes.find((l) => l !== safeCoinLane);
        this.obstacles.push({ type: "low", lane: other, zStart: z + 10, zEnd: z + 10.6, moving: false });
      }
      length = 26;
    } else if (idx === 4) {
      // Chill coin-weave breather (open track with sweeping coins and at most 1 overhead sign)
      const c1 = pick(lanes);
      const c2 = pick(lanes.filter((l) => l !== c1));
      this._addCoinLine(c1, z + 1, z + 10, 0.9, 5);
      this._addCoinLine(c2, z + 13, z + 22, 0.9, 5);
      const obsLane = lanes.find((l) => l !== c1 && l !== c2) ?? c1;
      this.obstacles.push({ type: "high", lane: obsLane, zStart: z + 8, zEnd: z + 8.6, moving: false });
      length = 22;
    } else if (idx === 5) {
      // Twin parked trains forming a thrilling clear alley (only unlocked after 250m)
      const openLane = pick(lanes);
      const closed = lanes.filter((l) => l !== openLane);
      for (const l of closed) {
        this.obstacles.push({
          type: "train",
          lane: l,
          zStart: z + 2,
          zEnd: z + 18,
          moving: false,
          theme: pick(TRAIN_THEMES),
          speed: 0,
          horned: true,
        });
      }
      this._addCoinLine(openLane, z + 2, z + 17, 0.9, 5);
      if (difficulty > 0.45 && Math.random() < 0.4) {
        this.obstacles.push({ type: "low", lane: openLane, zStart: z + 10, zEnd: z + 10.6, moving: false });
      }
      length = 24;
    } else {
      // Gentle staggered slalom (1 barrier now, 1 barrier well ahead)
      const l1 = pick(lanes);
      const l2 = pick(lanes.filter((l) => l !== l1));
      this.obstacles.push({ type: "full", lane: l1, zStart: z + 3, zEnd: z + 3.6, moving: false });
      this._addCoinLine(l2, z + 1, z + 8, 0.9, 4);
      this.obstacles.push({ type: "low", lane: l2, zStart: z + 15, zEnd: z + 15.6, moving: false });
      this._addCoinArc(l2, z + 15.3, 4.5, 0.9, 2.6, 4);
      length = 22;
    }

    // Generous power-up drops on open lanes or rooftops
    if (Math.random() < 0.36) {
      const kinds = ["magnet", "sneakers", "multiplier", "jetpack", "board"];
      const kind = pick(kinds);
      const pLane = pick(lanes);
      const pz = z + length * 0.5;
      const blocked = this.obstacles.some(
        (ob) => ob.lane === pLane && ob.zStart - 1.5 <= pz && ob.zEnd + 1.5 >= pz && ob.type !== "ramp"
      );
      if (!blocked) {
        this.powerups.push({
          kind,
          lane: pLane,
          x: pLane * LANE_WIDTH,
          y: 1.25,
          z: pz,
          phase: Math.random() * Math.PI * 2,
          collected: false,
        });
      } else {
        const train = this.obstacles.find(
          (ob) => ob.type === "train" && !ob.moving && ob.zStart + 2 <= pz && ob.zEnd - 2 >= pz
        );
        if (train) {
          this.powerups.push({
            kind,
            lane: train.lane,
            x: train.lane * LANE_WIDTH,
            y: TRAIN_HEIGHT + 1.15,
            z: pz,
            phase: Math.random() * Math.PI * 2,
            collected: false,
          });
        }
      }
    }

    this.nextSpawnZ = z + length + breathingGap;
  }

  _spawnSkyCoins() {
    for (let i = 0; i < 3; i++) {
      const lane = i % 3 - 1;
      this._addCoinLine(lane, 22 + i * 26, 44 + i * 26, TRAIN_HEIGHT + 3.0, 9);
    }
  }

  _addCoinLine(lane, zStart, zEnd, y, count) {
    const x = lane * LANE_WIDTH;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1);
      this.coinList.push({
        x,
        y,
        z: zStart + (zEnd - zStart) * t,
        phase: i * 0.55,
        collected: false,
      });
    }
  }

  _addCoinArc(lane, zCenter, span, baseY, peakY, count) {
    const x = lane * LANE_WIDTH;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const z = zCenter - span * 0.5 + span * t;
      const y = baseY + Math.sin(t * Math.PI) * (peakY - baseY);
      this.coinList.push({ x, y, z, phase: i * 0.4, collected: false });
    }
  }

  _burst(x, y, z, color, count, power) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * sp,
        vy: 1.8 + Math.random() * power * 0.85,
        vz: Math.sin(a) * sp * 0.5,
        size: 0.1 + Math.random() * 0.08,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  _popup(x, y, z, text, color = "#fff", scale = 1) {
    this.popups.push({ x, y, z, text, color, scale, life: 0.85, maxLife: 0.85 });
  }
}
