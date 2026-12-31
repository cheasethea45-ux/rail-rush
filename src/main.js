import { SoundEngine } from "./audio.js?v=5";
import { Renderer } from "./renderer.js?v=5";
import { GameEngine } from "./engine.js?v=5";
import { CHARACTERS, BOARDS, getCharById, getBoardById } from "./catalog.js?v=5";

const canvas = document.getElementById("game-canvas");
const hud = document.getElementById("hud");
const startOverlay = document.getElementById("start-overlay");
const pauseOverlay = document.getElementById("pause-overlay");
const gameoverOverlay = document.getElementById("gameover-overlay");
const shopOverlay = document.getElementById("shop-overlay");

const playBtn = document.getElementById("play-btn");
const shopBtn = document.getElementById("shop-btn");
const shopGoBtn = document.getElementById("shop-go-btn");
const shopDoneBtn = document.getElementById("shop-done-btn");
const tabChars = document.getElementById("tab-chars");
const tabBoards = document.getElementById("tab-boards");
const shopGrid = document.getElementById("shop-grid");
const shopCoins = document.getElementById("shop-coins");
const shopMsg = document.getElementById("shop-msg");
const eqCharName = document.getElementById("eq-char-name");
const eqBoardName = document.getElementById("eq-board-name");
const pauseBtn = document.getElementById("pause-btn");
const muteBtn = document.getElementById("mute-btn");
const iconSoundOn = document.getElementById("icon-sound-on");
const iconSoundOff = document.getElementById("icon-sound-off");
const resumeBtn = document.getElementById("resume-btn");
const restartPauseBtn = document.getElementById("restart-pause-btn");
const homePauseBtn = document.getElementById("home-pause-btn");
const retryBtn = document.getElementById("retry-btn");
const homeGoBtn = document.getElementById("home-go-btn");
const boardFabWrap = document.getElementById("board-fab-wrap");
const boardFab = document.getElementById("board-fab");
const boardFabCount = document.getElementById("board-fab-count");

const menuBest = document.getElementById("menu-best");
const menuCoins = document.getElementById("menu-coins");
const scoreVal = document.getElementById("score-value");
const distVal = document.getElementById("dist-value");
const bestVal = document.getElementById("best-value");
const coinVal = document.getElementById("coin-value");
const multBadge = document.getElementById("multiplier-badge");
const boardPill = document.getElementById("hoverboard-pill");
const boardCountEl = document.getElementById("board-count");
const powerupStack = document.getElementById("powerup-stack");
const dangerBanner = document.getElementById("danger-banner");

const pauseScore = document.getElementById("pause-score");
const pauseCoins = document.getElementById("pause-coins");
const goScore = document.getElementById("go-score");
const goBest = document.getElementById("go-best");
const goCoins = document.getElementById("go-coins");
const goDist = document.getElementById("go-dist");
const crashReason = document.getElementById("crash-reason");
const newBestRibbon = document.getElementById("new-best-ribbon");

const sound = new SoundEngine();
const renderer = new Renderer(canvas);
const engine = new GameEngine(sound, (ev) => {
  if (ev === "state") syncOverlays();
  syncHUD();
});

function fmt(n) {
  return Math.floor(n).toLocaleString();
}

function handleResize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", handleResize);
handleResize();

let shopOpen = false;
let shopTab = "chars"; // chars | boards

function renderShop() {
  shopCoins.textContent = fmt(engine.bankCoins);
  tabChars.classList.toggle("active", shopTab === "chars");
  tabChars.setAttribute("aria-selected", String(shopTab === "chars"));
  tabBoards.classList.toggle("active", shopTab === "boards");
  tabBoards.setAttribute("aria-selected", String(shopTab === "boards"));
  engine.setPreviewBoard(shopOpen && shopTab === "boards");

  if (shopTab === "chars") {
    shopGrid.innerHTML = CHARACTERS.map((ch) => {
      const unlocked = engine.unlockedChars.includes(ch.id);
      const selected = engine.selectedChar === ch.id;
      const canBuy = engine.bankCoins >= ch.cost;
      const stateCls = selected ? "equipped" : unlocked ? "" : canBuy ? "price" : "locked";
      const stateTxt = selected ? "EQUIPPED" : unlocked ? "EQUIP" : `${ch.cost} 🪙`;
      return `
        <button class="shop-item ${selected ? "selected" : ""}" type="button" data-kind="char" data-id="${ch.id}">
          <div class="swatch-wrap" style="background:${ch.hoodie};">
            <span class="char-swatch-cap" style="background:${ch.cap};"></span>
            <span class="char-swatch-pack" style="background:${ch.pack};"></span>
          </div>
          <span class="item-name">${ch.name}</span>
          <span class="item-tag">${ch.tag}</span>
          <span class="item-state ${stateCls}">${stateTxt}</span>
        </button>`;
    }).join("");
  } else {
    shopGrid.innerHTML = BOARDS.map((b) => {
      const unlocked = engine.unlockedBoards.includes(b.id);
      const selected = engine.selectedBoard === b.id;
      const canBuy = engine.bankCoins >= b.cost;
      const stateCls = selected ? "equipped" : unlocked ? "" : canBuy ? "price" : "locked";
      const stateTxt = selected ? "EQUIPPED" : unlocked ? "EQUIP" : `${b.cost} 🪙`;
      const visual =
        b.shape === "ski"
          ? `<div class="board-swatch-ski"><i style="background:${b.deck};"></i><i style="background:${b.deck};"></i></div>`
          : `<div class="board-swatch-deck" style="background:${b.deck};box-shadow:0 0 10px ${b.glow};"></div>`;
      return `
        <button class="shop-item ${selected ? "selected" : ""}" type="button" data-kind="board" data-id="${b.id}">
          <div class="swatch-wrap" style="background:rgba(15,30,54,0.92);">
            ${visual}
          </div>
          <span class="item-name">${b.name}</span>
          <span class="item-skill">${b.skillLabel}</span>
          <span class="item-state ${stateCls}">${stateTxt}</span>
        </button>`;
    }).join("");
  }

  shopGrid.querySelectorAll(".shop-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      const id = btn.dataset.id;
      const kind = btn.dataset.kind;
      if (kind === "char") {
        const ch = getCharById(id);
        const ok = engine.selectOrBuyChar(id);
        shopMsg.textContent = ok
          ? `Equipped ${ch.name}!`
          : `Need ${ch.cost - engine.bankCoins} more coins to unlock ${ch.name}.`;
      } else {
        const b = getBoardById(id);
        const ok = engine.selectOrBuyBoard(id);
        shopMsg.textContent = ok
          ? `${b.name}: ${b.skillDesc}!`
          : `Need ${b.cost - engine.bankCoins} more coins for ${b.name} (${b.skillLabel}).`;
      }
      syncOverlays();
      renderShop();
    });
  });
}

function openShop(defaultTab = "chars") {
  sound.unlock();
  sound.playClick();
  if (engine.mode === "gameover") {
    engine.goHome();
  }
  shopOpen = true;
  shopTab = defaultTab;
  shopMsg.textContent =
    defaultTab === "boards"
      ? `${getBoardById(engine.selectedBoard).name}: ${getBoardById(engine.selectedBoard).skillDesc}`
      : "Pick your runner & ski board — live preview below!";
  syncOverlays();
  renderShop();
}

function closeShop() {
  sound.playClick();
  shopOpen = false;
  engine.setPreviewBoard(false);
  syncOverlays();
}

function syncOverlays() {
  const m = engine.mode;
  startOverlay.classList.toggle("hidden", m !== "menu" || shopOpen);
  shopOverlay.classList.toggle("hidden", !shopOpen);
  hud.classList.toggle("hidden", m !== "playing" && m !== "paused");
  boardFabWrap.classList.toggle("hidden", m !== "playing");
  pauseOverlay.classList.toggle("hidden", m !== "paused");
  gameoverOverlay.classList.toggle("hidden", m !== "gameover");

  menuBest.textContent = fmt(engine.bestScore);
  menuCoins.textContent = fmt(engine.bankCoins);
  eqCharName.textContent = getCharById(engine.selectedChar).name;
  eqBoardName.textContent = getBoardById(engine.selectedBoard).name;

  if (m === "paused") {
    pauseScore.textContent = fmt(engine.score);
    pauseCoins.textContent = fmt(engine.coins);
  } else if (m === "gameover") {
    goScore.textContent = fmt(engine.score);
    goBest.textContent = fmt(engine.bestScore);
    goCoins.textContent = fmt(engine.coins);
    goDist.textContent = `${Math.floor(engine.distance)}m`;
    crashReason.textContent = engine.crashReason;
    newBestRibbon.classList.toggle("hidden", !engine.newBest);
  }
}

const PU_META = [
  { key: "hoverboardTimer", max: 28, label: "Hoverboard", color: "#20c997", bg: "#099268", icon: "◆" },
  { key: "jetpackTimer", max: 6.2, label: "Jetpack", color: "#339af0", bg: "#1864ab", icon: "⚡" },
  { key: "magnetTimer", max: 11, label: "Coin Magnet", color: "#ff6b6b", bg: "#c92a2a", icon: "U" },
  { key: "sneakersTimer", max: 11, label: "Super Jump", color: "#38d9a9", bg: "#0ca678", icon: "↑" },
  { key: "multiplierTimer", max: 12, label: "2× Score", color: "#fcc419", bg: "#e67700", icon: "2×" },
];

let lastPuSignature = "";

function syncHUD() {
  const p = engine.player;
  scoreVal.textContent = fmt(engine.score);
  distVal.textContent = `${Math.floor(engine.distance)}m`;
  bestVal.textContent = fmt(Math.max(engine.bestScore, engine.score));
  coinVal.textContent = fmt(engine.coins);
  boardCountEl.textContent = engine.boardCount;
  boardFabCount.textContent = engine.boardCount;
  boardPill.classList.toggle("active", p.hoverboardTimer > 0);
  boardFab.disabled = engine.boardCount <= 0 || p.hoverboardTimer > 0;
  boardFab.style.opacity = boardFab.disabled ? "0.45" : "1";

  const activeBoard = p.hoverboardTimer > 0 ? getBoardById(p.boardId) : null;
  const boosted = p.multiplierTimer > 0 || Boolean(activeBoard && activeBoard.doubleScore);
  multBadge.textContent = boosted ? "x2" : "x1";
  multBadge.classList.toggle("boosted", boosted);

  const guardDanger = engine.mode === "playing" && engine.guard.closeTimer > 0.25 && engine.distance > 140;
  dangerBanner.classList.toggle("hidden", !guardDanger);

  // Update active power-up progress bars cleanly (including active board/ski skill name!)
  const active = PU_META.filter((m) => p[m.key] > 0.05).map((m) => {
    if (m.key === "hoverboardTimer" && activeBoard) {
      return {
        ...m,
        max: activeBoard.duration || 28,
        label: `${activeBoard.name} • ${activeBoard.skillLabel}`,
        color: activeBoard.deck,
      };
    }
    return m;
  });
  const sig = active.map((a) => `${a.key}:${a.label}`).join(",");
  if (sig !== lastPuSignature) {
    lastPuSignature = sig;
    powerupStack.innerHTML = active
      .map(
        (a) => `
      <div class="pu-item" data-pu="${a.key}">
        <div class="pu-icon" style="background:${a.bg};color:#fff;">${a.icon}</div>
        <div class="pu-body">
          <div class="pu-label">${a.label}</div>
          <div class="pu-bar"><div class="pu-fill" style="background:${a.color};width:100%;"></div></div>
        </div>
      </div>`
      )
      .join("");
  }
  for (const a of active) {
    const el = powerupStack.querySelector(`[data-pu="${a.key}"] .pu-fill`);
    if (el) {
      const pct = Math.max(0, Math.min(100, (p[a.key] / a.max) * 100));
      el.style.width = `${pct}%`;
    }
  }
}

function toggleMute() {
  sound.unlock();
  const muted = sound.toggleMute();
  iconSoundOn.classList.toggle("hidden", muted);
  iconSoundOff.classList.toggle("hidden", !muted);
}

// Ensure Web Audio unlocks reliably on the very first user gesture anywhere on screen
["pointerdown", "touchstart", "click"].forEach((evName) => {
  window.addEventListener(evName, () => sound.unlock(), { passive: true });
});

// Button bindings
playBtn.addEventListener("click", () => {
  shopOpen = false;
  engine.setPreviewBoard(false);
  sound.unlock();
  engine.startGame();
});
shopBtn.addEventListener("click", () => openShop("chars"));
shopGoBtn.addEventListener("click", () => openShop("boards"));
shopDoneBtn.addEventListener("click", closeShop);
tabChars.addEventListener("click", () => {
  sound.unlock();
  sound.playClick();
  shopTab = "chars";
  shopMsg.textContent = "Switch runners anytime — unlocked heroes are free!";
  renderShop();
});
tabBoards.addEventListener("click", () => {
  sound.unlock();
  sound.playClick();
  shopTab = "boards";
  const b = getBoardById(engine.selectedBoard);
  shopMsg.textContent = `${b.name}: ${b.skillDesc}`;
  renderShop();
});
retryBtn.addEventListener("click", () => engine.startGame());
restartPauseBtn.addEventListener("click", () => engine.startGame());
resumeBtn.addEventListener("click", () => engine.togglePause());
pauseBtn.addEventListener("click", () => {
  sound.unlock();
  sound.playClick();
  engine.togglePause();
});
homePauseBtn.addEventListener("click", () => {
  sound.playClick();
  engine.goHome();
});
homeGoBtn.addEventListener("click", () => {
  sound.playClick();
  engine.goHome();
});
muteBtn.addEventListener("click", toggleMute);
boardFab.addEventListener("click", () => engine.activateBoard());

// Keyboard input
window.addEventListener("keydown", (e) => {
  const code = e.code;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
    e.preventDefault();
  }
  sound.unlock();

  if (code === "KeyM") {
    toggleMute();
    return;
  }

  if (code === "KeyP" || code === "Escape") {
    if (shopOpen) {
      closeShop();
      return;
    }
    if (engine.mode === "playing" || engine.mode === "paused") {
      engine.togglePause();
    }
    return;
  }

  if (shopOpen) return;

  if (engine.mode === "menu" && (code === "Enter" || code === "Space")) {
    engine.startGame();
    return;
  }

  if (engine.mode === "gameover" && (code === "Enter" || code === "Space" || code === "KeyR")) {
    engine.startGame();
    return;
  }

  if (engine.mode !== "playing") return;

  if (code === "ArrowLeft" || code === "KeyA") engine.moveLane(-1);
  else if (code === "ArrowRight" || code === "KeyD") engine.moveLane(1);
  else if (code === "ArrowUp" || code === "KeyW") engine.jump();
  else if (code === "ArrowDown" || code === "KeyS") engine.roll();
  else if (code === "Space" || code === "KeyB" || code === "ShiftLeft" || code === "ShiftRight") {
    engine.activateBoard();
  }
});

// Unified Pointer Swipe & Double-Tap Controls (works on touch & mouse drag)
let pStartX = 0;
let pStartY = 0;
let pActive = false;
let swipeConsumed = false;
let lastTapTime = 0;

canvas.addEventListener("pointerdown", (e) => {
  if (engine.mode !== "playing") return;
  sound.unlock();
  pStartX = e.clientX;
  pStartY = e.clientY;
  pActive = true;
  swipeConsumed = false;

  const now = performance.now();
  if (now - lastTapTime < 280) {
    engine.activateBoard();
    lastTapTime = 0;
  } else {
    lastTapTime = now;
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!pActive || swipeConsumed || engine.mode !== "playing") return;
  const dx = e.clientX - pStartX;
  const dy = e.clientY - pStartY;
  const threshold = 28;
  if (Math.hypot(dx, dy) < threshold) return;
  swipeConsumed = true;
  if (Math.abs(dx) > Math.abs(dy)) {
    engine.moveLane(dx > 0 ? 1 : -1);
  } else {
    if (dy < 0) engine.jump();
    else engine.roll();
  }
});

window.addEventListener("pointerup", () => {
  pActive = false;
  swipeConsumed = false;
});

// Main animation loop with clamped delta-time for tab-switch safety
let lastTime = performance.now();
let hudAccum = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  engine.update(dt);
  renderer.render(engine.getRenderState());

  hudAccum += dt;
  if (engine.mode === "playing" && hudAccum >= 0.05) {
    hudAccum = 0;
    syncHUD();
  }

  requestAnimationFrame(frame);
}

// Initial render & loop start
syncOverlays();
syncHUD();
requestAnimationFrame(frame);
