// Sunlit cel-shaded 3D perspective projection renderer on Canvas 2D
import { getCharById, getBoardById } from "./catalog.js?v=4";

export const LANE_WIDTH = 2.6;
export const TRAIN_HEIGHT = 2.95;
export const TRAIN_HALF_W = 1.06;
export const TRACK_HALF_W = 4.35;
export const CURB_OUTER_W = 5.45;
export const FAR_Z = 108;

let FOG_RGB = [176, 224, 248];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function lerpHex(hexA, hexB, t) {
  if (t <= 0.001) return hexA;
  if (t >= 0.999) return hexB;
  const [r, g, b] = lerpRgb(hexToRgb(hexA), hexToRgb(hexB), t);
  return `rgb(${r},${g},${b})`;
}

function parseColorRgb(col) {
  if (col[0] === "#") return hexToRgb(col);
  const m = col.match(/\d+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [128, 128, 128];
}

function fogColor(col, depth, start = 48, end = FAR_Z) {
  const t = clamp((depth - start) / (end - start), 0, 0.88);
  if (t <= 0.001) return col;
  const [r, g, b] = parseColorRgb(col);
  const nr = Math.round(r + (FOG_RGB[0] - r) * t);
  const ng = Math.round(g + (FOG_RGB[1] - g) * t);
  const nb = Math.round(b + (FOG_RGB[2] - b) * t);
  return `rgb(${nr},${ng},${nb})`;
}

// Dynamic world zones cycling smoothly every 120m (Sunny -> Sunset -> Neon Night -> Morning Dawn)
export const WORLD_ZONE_LEN = 120;
export const WORLD_THEMES = [
  {
    name: "SUNNY CITY",
    sky: ["#1c7ed6", "#4dabf7", "#a5d8ff", "#d8f2ff"],
    fog: [176, 224, 248],
    sunColor: "#fff9db",
    sunGlow: "#ffe066",
    sunY: 0.44,
    cloud: "#ffffff",
    bldg: "#6ba3c8",
    bldgDark: "#5a93b9",
    win: "#ccebff",
    groundTop: "#85c7e8",
    groundMid: "#6f8a99",
    groundBot: "#4a5c68",
    bedA: "#79746c",
    bedB: "#68645d",
    curbA: "#cfd4d8",
    curbB: "#bfc6cb",
    wallLA: "#d97a54",
    wallLB: "#c76844",
    wallRA: "#e08e5a",
    wallRB: "#cf7948",
    posterA: "#38d9a9",
    posterB: "#ffd43b",
    posterR: "#ff6b6b",
    stars: 0,
    isNight: 0,
    lampGlow: 0,
  },
  {
    name: "SUNSET BLVD",
    sky: ["#3b2358", "#9c36b5", "#f76707", "#ffd8a8"],
    fog: [242, 168, 128],
    sunColor: "#fff3bf",
    sunGlow: "#ff922b",
    sunY: 0.72,
    cloud: "#ffc9c9",
    bldg: "#5f3d7a",
    bldgDark: "#492c63",
    win: "#ffe066",
    groundTop: "#d08a7e",
    groundMid: "#6f5670",
    groundBot: "#3b2c44",
    bedA: "#6b5a5c",
    bedB: "#5a4a4e",
    curbA: "#d8b4a0",
    curbB: "#c49f8b",
    wallLA: "#c25969",
    wallLB: "#a84656",
    wallRA: "#d96f55",
    wallRB: "#be5b44",
    posterA: "#ffe066",
    posterB: "#ff8787",
    posterR: "#74c0fc",
    stars: 0.35,
    isNight: 0.3,
    lampGlow: 0.55,
  },
  {
    name: "NEON NIGHT",
    sky: ["#080d21", "#121c42", "#1e2e66", "#2f4380"],
    fog: [34, 48, 96],
    sunColor: "#f8f9fa",
    sunGlow: "#74c0fc",
    sunY: 0.34,
    cloud: "#334770",
    bldg: "#142042",
    bldgDark: "#0e1730",
    win: "#38d9a9",
    groundTop: "#22335e",
    groundMid: "#1e2942",
    groundBot: "#121829",
    bedA: "#3a4052",
    bedB: "#2e3344",
    curbA: "#58627a",
    curbB: "#495268",
    wallLA: "#2c346b",
    wallLB: "#232a57",
    wallRA: "#3a2c6b",
    wallRB: "#2e2257",
    posterA: "#22b8cf",
    posterB: "#f06595",
    posterR: "#ffd43b",
    stars: 1.0,
    isNight: 1.0,
    lampGlow: 1.0,
  },
  {
    name: "MORNING DAWN",
    sky: ["#339af0", "#74c0fc", "#ffec99", "#ffd8a8"],
    fog: [228, 224, 212],
    sunColor: "#fff9db",
    sunGlow: "#ffd43b",
    sunY: 0.58,
    cloud: "#fff4e6",
    bldg: "#6c9bb0",
    bldgDark: "#58859a",
    win: "#fff3bf",
    groundTop: "#b8d0c8",
    groundMid: "#6f8e88",
    groundBot: "#485f5e",
    bedA: "#7b756b",
    bedB: "#6a645b",
    curbA: "#e3dcd2",
    curbB: "#d1c9be",
    wallLA: "#4ba39a",
    wallLB: "#3d8b83",
    wallRA: "#e8a87c",
    wallRB: "#d19369",
    posterA: "#ffd43b",
    posterB: "#74c0fc",
    posterR: "#69db7c",
    stars: 0,
    isNight: 0,
    lampGlow: 0.15,
  },
];

function blendThemes(a, b, t) {
  return {
    sky: [0, 1, 2, 3].map((i) => lerpHex(a.sky[i], b.sky[i], t)),
    fog: lerpRgb(a.fog, b.fog, t),
    sunColor: lerpHex(a.sunColor, b.sunColor, t),
    sunGlow: lerpHex(a.sunGlow, b.sunGlow, t),
    sunY: a.sunY + (b.sunY - a.sunY) * t,
    cloud: lerpHex(a.cloud, b.cloud, t),
    bldg: lerpHex(a.bldg, b.bldg, t),
    bldgDark: lerpHex(a.bldgDark, b.bldgDark, t),
    win: lerpHex(a.win, b.win, t),
    groundTop: lerpHex(a.groundTop, b.groundTop, t),
    groundMid: lerpHex(a.groundMid, b.groundMid, t),
    groundBot: lerpHex(a.groundBot, b.groundBot, t),
    bedA: lerpHex(a.bedA, b.bedA, t),
    bedB: lerpHex(a.bedB, b.bedB, t),
    curbA: lerpHex(a.curbA, b.curbA, t),
    curbB: lerpHex(a.curbB, b.curbB, t),
    wallLA: lerpHex(a.wallLA, b.wallLA, t),
    wallLB: lerpHex(a.wallLB, b.wallLB, t),
    wallRA: lerpHex(a.wallRA, b.wallRA, t),
    wallRB: lerpHex(a.wallRB, b.wallRB, t),
    posterA: lerpHex(a.posterA, b.posterA, t),
    posterB: lerpHex(a.posterB, b.posterB, t),
    posterR: lerpHex(a.posterR, b.posterR, t),
    stars: a.stars + (b.stars - a.stars) * t,
    isNight: a.isNight + (b.isNight - a.isNight) * t,
    lampGlow: a.lampGlow + (b.lampGlow - a.lampGlow) * t,
  };
}

function getWorldTheme(distance) {
  const n = WORLD_THEMES.length;
  const pos = (Math.max(0, distance) / WORLD_ZONE_LEN) % n;
  const i = Math.floor(pos);
  const frac = pos - i;
  // Hold each theme clearly, then smoothly cross-fade over the last 25% of the zone
  const t = frac > 0.75 ? (frac - 0.75) / 0.25 : 0;
  return blendThemes(WORLD_THEMES[i], WORLD_THEMES[(i + 1) % n], t);
}

const TRAIN_THEMES = {
  blue: { body: "#1d73c9", side: "#15599e", roof: "#4da3ff", stripe: "#ffd43b", front: "#2180e0", sign: "#0e2b4d" },
  red: { body: "#e03e3e", side: "#b52828", roof: "#ff7272", stripe: "#fff3bf", front: "#ed4a4a", sign: "#3d1111" },
  teal: { body: "#0ca678", side: "#097f5c", roof: "#38d9a9", stripe: "#ffe066", front: "#12b886", sign: "#083328" },
  orange: { body: "#f76707", side: "#cc5200", roof: "#ffa94d", stripe: "#fff9db", front: "#fd7e14", sign: "#471e03" },
};

const CITY_BUILDINGS = [
  { u: -0.46, w: 0.08, h: 0.25, c: "#6ba3c8", win: "#bce3f8" },
  { u: -0.37, w: 0.06, h: 0.19, c: "#7cb0d1", win: "#d0ebff" },
  { u: -0.29, w: 0.09, h: 0.30, c: "#5a93b9", win: "#b3dcf5" },
  { u: -0.19, w: 0.07, h: 0.16, c: "#82b7d6", win: "#ddf0fc" },
  { u: -0.10, w: 0.06, h: 0.22, c: "#6ca6cb", win: "#cde9fa" },
  { u: 0.04, w: 0.07, h: 0.21, c: "#6ca6cb", win: "#cde9fa" },
  { u: 0.12, w: 0.08, h: 0.29, c: "#5b95bc", win: "#b9e0f7" },
  { u: 0.22, w: 0.06, h: 0.17, c: "#7eb3d3", win: "#d8eefc" },
  { u: 0.30, w: 0.09, h: 0.27, c: "#6199be", win: "#bee2f7" },
  { u: 0.40, w: 0.07, h: 0.20, c: "#77aecf", win: "#d2ebfa" },
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.camX = 0;
    this.camY = 4.6;
    this.camZ = -6.8;
    this.fov = 560;
    this.horizonY = 230;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  resize(width, height) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Scale FOV nicely for both desktop landscape and narrow mobile viewports
    const aspect = this.width / this.height;
    this.fov = Math.min(this.width * 0.82, this.height * 0.86);
    this.horizonY = this.height * (aspect < 0.8 ? 0.34 : 0.28);
  }

  project(x, y, z) {
    const rz = z - this.camZ;
    if (rz <= 0.35) return null;
    const scale = this.fov / rz;
    return {
      x: this.width * 0.5 + (x - this.camX) * scale + this.shakeX,
      y: this.horizonY - (y - this.camY) * scale + this.shakeY,
      s: scale,
      rz,
    };
  }

  quad(p1, p2, p3, p4, fill, stroke = null, lineWidth = 1) {
    if (!p1 || !p2 || !p3 || !p4) return;
    const c = this.ctx;
    c.beginPath();
    c.moveTo(p1.x, p1.y);
    c.lineTo(p2.x, p2.y);
    c.lineTo(p3.x, p3.y);
    c.lineTo(p4.x, p4.y);
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lineWidth;
      c.stroke();
    }
  }

  worldQuad(a, b, c, d, fill, stroke = null, lineWidth = 1) {
    this.quad(
      this.project(a[0], a[1], a[2]),
      this.project(b[0], b[1], b[2]),
      this.project(c[0], c[1], c[2]),
      this.project(d[0], d[1], d[2]),
      fill,
      stroke,
      lineWidth
    );
  }

  render(state) {
    const c = this.ctx;
    const { player, time, distance, speed } = state;

    // Smooth camera tracking with dynamic FOV lift during jetpack
    const jetLift = player.jetpackTimer > 0 ? 1.85 : 0;
    const targetCamX = player.x * 0.56;
    const targetCamY = 4.95 + player.y * 0.52 + jetLift;
    this.camX += (targetCamX - this.camX) * 0.14;
    this.camY += (targetCamY - this.camY) * 0.12;
    this.camZ = -8.5 - Math.min(0.8, Math.max(0, (speed - 24) * 0.02));

    if (state.shake > 0.01) {
      this.shakeX = (Math.random() - 0.5) * state.shake * 18;
      this.shakeY = (Math.random() - 0.5) * state.shake * 14;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Compute smoothly cycling world theme (Sunny -> Sunset -> Neon Night -> Dawn)
    this.theme = getWorldTheme(state.mode === "menu" ? 0 : distance);
    FOG_RGB = this.theme.fog;

    this.drawSkyAndCity(time, distance);
    this.drawTrackEnvironment(distance);

    // Draw flat track contact shadows first
    this.drawShadows(state);

    // Collect renderables sorted back-to-front by reference Z
    const items = [];

    // Include overhead signal gantries in depth-sorted pass so closer trains occlude poles properly
    const gantryStep = 30;
    const gantryOffset = distance % gantryStep;
    for (let z = gantryStep - gantryOffset; z < FAR_Z; z += gantryStep) {
      if (z < 1.2) continue;
      items.push({ sortZ: z, kind: "gantry", data: { z } });
    }

    for (const ob of state.obstacles) {
      if (ob.zEnd < this.camZ + 0.5 || ob.zStart > FAR_Z) continue;
      // Sort by nearest visible Z so front faces overlap cleanly
      const sortZ = ob.type === "train" ? (ob.zStart + ob.zEnd) * 0.5 : ob.zStart;
      items.push({ sortZ: ob.zStart > 0.5 ? ob.zStart + (ob.type === "train" ? 1 : 0) : ob.zEnd, kind: "obstacle", data: ob, keyZ: sortZ });
    }

    for (const coin of state.coins) {
      if (coin.collected || coin.z < this.camZ + 0.6 || coin.z > FAR_Z) continue;
      items.push({ sortZ: coin.z, kind: "coin", data: coin });
    }

    for (const pu of state.powerups) {
      if (pu.collected || pu.z < this.camZ + 0.6 || pu.z > FAR_Z) continue;
      items.push({ sortZ: pu.z, kind: "powerup", data: pu });
    }

    // Add player and guard into depth list
    if (state.guard.dist > 0.25) {
      items.push({ sortZ: -state.guard.dist, kind: "guard", data: state.guard });
    }
    items.push({ sortZ: 0.05, kind: "player", data: player });

    // Better sort: trains that extend PAST z=0 stay behind or ahead properly based on lane & player height
    items.sort((a, b) => {
      if (a.kind === "obstacle" && a.data.type === "train" && b.kind === "player") {
        // Player on top of train is always drawn after the train
        if (b.data.y >= TRAIN_HEIGHT - 0.35 && a.data.zStart <= 1.2 && a.data.zEnd >= -1.2) return -1;
        if (a.data.zStart <= 0.1 && a.data.zEnd >= -0.6) return -1;
      }
      if (b.kind === "obstacle" && b.data.type === "train" && a.kind === "player") {
        if (a.data.y >= TRAIN_HEIGHT - 0.35 && b.data.zStart <= 1.2 && b.data.zEnd >= -1.2) return 1;
        if (b.data.zStart <= 0.1 && b.data.zEnd >= -0.6) return 1;
      }
      return b.sortZ - a.sortZ;
    });

    for (const item of items) {
      if (item.kind === "gantry") {
        this.drawSingleGantry(item.data.z);
      } else if (item.kind === "obstacle") {
        const ob = item.data;
        if (ob.type === "train") this.drawTrain(ob, time);
        else if (ob.type === "ramp") this.drawRamp(ob);
        else if (ob.type === "low") this.drawLowBarrier(ob);
        else if (ob.type === "high") this.drawHighBarrier(ob);
        else if (ob.type === "full") this.drawTallBarrier(ob);
      } else if (item.kind === "coin") {
        this.drawCoin(item.data, time);
      } else if (item.kind === "powerup") {
        this.drawPowerup(item.data, time);
      } else if (item.kind === "guard") {
        this.drawGuard(item.data, player, time, state.mode);
      } else if (item.kind === "player") {
        this.drawPlayer(player, time, state.mode, state.previewBoard);
      }
    }

    // Particles & floating score popups
    this.drawParticles(state.particles);
    this.drawPopups(state.popups);

    // Speed lines during high speed or jetpack
    if (state.mode === "playing" && (speed > 34 || player.jetpackTimer > 0)) {
      this.drawSpeedLines(time, player.jetpackTimer > 0 ? 1 : (speed - 34) / 22);
    }

    // Red flash vignette on stumble/crash
    if (state.flashAlpha > 0.01) {
      c.fillStyle = `rgba(255, 70, 70, ${state.flashAlpha * 0.42})`;
      c.fillRect(0, 0, this.width, this.height);
    }
    if (state.powerFlash > 0.01) {
      c.fillStyle = `rgba(255, 240, 140, ${state.powerFlash * 0.25})`;
      c.fillRect(0, 0, this.width, this.height);
    }
  }

  drawSkyAndCity(time, distance) {
    const c = this.ctx;
    const w = this.width;
    const hy = this.horizonY + 10;
    const th = this.theme || WORLD_THEMES[0];

    // Dynamic cycling sky gradient
    const sky = c.createLinearGradient(0, 0, 0, hy + 40);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(0.5, th.sky[1]);
    sky.addColorStop(0.84, th.sky[2]);
    sky.addColorStop(1, th.sky[3]);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, this.height);

    // Twinkling stars at dusk/night
    if (th.stars > 0.02) {
      c.save();
      for (let i = 0; i < 38; i++) {
        const sx = ((i * 197 + 43) % 1000) / 1000 * w;
        const sy = ((i * 131 + 17) % 1000) / 1000 * (hy * 0.86);
        const tw = 0.45 + 0.55 * Math.sin(time * (2 + (i % 4)) + i * 1.7);
        c.globalAlpha = th.stars * tw * 0.9;
        c.fillStyle = i % 5 === 0 ? "#a5d8ff" : "#fff9db";
        c.beginPath();
        c.arc(sx, sy, i % 6 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    // Sun OR glowing Crescent Moon + atmospheric halo
    const sunX = w * 0.76;
    const sunY = hy * th.sunY;
    const sunGlow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 136);
    const [gr, gg, gb] = parseColorRgb(th.sunGlow);
    sunGlow.addColorStop(0, th.sunColor);
    sunGlow.addColorStop(0.28, `rgba(${gr},${gg},${gb},0.55)`);
    sunGlow.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
    c.fillStyle = sunGlow;
    c.beginPath();
    c.arc(sunX, sunY, 136, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = th.sunColor;
    c.beginPath();
    c.arc(sunX, sunY, 26, 0, Math.PI * 2);
    c.fill();
    if (th.isNight > 0.55) {
      // Crisp crescent cutout for night moon
      c.fillStyle = th.sky[1];
      c.beginPath();
      c.arc(sunX + 10, sunY - 6, 22, 0, Math.PI * 2);
      c.fill();
    }

    // Soft drifting clouds tinted to current time of day
    c.fillStyle = th.cloud;
    c.globalAlpha = th.isNight > 0.6 ? 0.38 : 0.88;
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 290 - time * (6 + (i % 3) * 2) - this.camX * 6) % (w + 260)) + (w + 260)) % (w + 260) - 130;
      const cy = 44 + (i % 3) * 34;
      const s = 0.75 + (i % 2) * 0.35;
      c.beginPath();
      c.ellipse(cx, cy, 48 * s, 16 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(cx - 24 * s, cy + 5 * s, 28 * s, 13 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(cx + 26 * s, cy + 4 * s, 32 * s, 14 * s, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // Parallax city skyline silhouette shifting subtly with distance
    const shift = -this.camX * 8;
    const cityScroll = (distance * 0.35) % (w * 0.14);
    for (let idx = 0; idx < CITY_BUILDINGS.length; idx++) {
      const b = CITY_BUILDINGS[idx];
      const bx = w * 0.5 + b.u * w + shift - cityScroll * 0.15;
      const bw = b.w * w;
      const bh = b.h * this.height * 0.65;
      const by = hy - bh;
      c.fillStyle = idx % 2 === 0 ? th.bldg : th.bldgDark;
      c.fillRect(bx, by, bw, bh + 30);

      // Little rooftop accent
      c.fillStyle = th.isNight > 0.5 ? "rgba(56,217,169,0.28)" : "rgba(255,255,255,0.22)";
      c.fillRect(bx, by, bw, 4);

      // Windows grid (bright warm/neon lights at sunset & night)
      c.fillStyle = th.win;
      const cols = Math.max(2, Math.floor(bw / 16));
      const rows = Math.max(3, Math.floor(bh / 22));
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          if ((r * 7 + col * 3 + idx) % 4 === 0) continue;
          const wx = bx + 6 + col * ((bw - 12) / cols);
          const wy = by + 12 + r * 18;
          c.fillRect(wx, wy, 5, 9);
        }
      }
    }

    // Distant ground band below horizon tinted by theme
    const gBand = c.createLinearGradient(0, hy - 2, 0, this.height);
    gBand.addColorStop(0, th.groundTop);
    gBand.addColorStop(0.18, th.groundMid);
    gBand.addColorStop(1, th.groundBot);
    c.fillStyle = gBand;
    c.fillRect(0, hy, w, this.height - hy);
  }

  drawTrackEnvironment(distance) {
    const zNear = this.camZ + 0.5;
    const th = this.theme || WORLD_THEMES[0];

    // Ballast gravel bed
    this.worldQuad(
      [-TRACK_HALF_W, 0, zNear],
      [TRACK_HALF_W, 0, zNear],
      [TRACK_HALF_W, 0, FAR_Z],
      [-TRACK_HALF_W, 0, FAR_Z],
      th.bedB
    );

    // Subtle alternating track segments for speed depth
    const segLen = 5;
    const segOffset = distance % (segLen * 2);
    for (let z = -segOffset; z < FAR_Z; z += segLen) {
      const z0 = Math.max(zNear, z);
      const z1 = Math.min(FAR_Z, z + segLen);
      if (z1 <= z0) continue;
      const even = Math.floor((z + distance + 0.01) / segLen) % 2 === 0;
      const bedCol = fogColor(even ? th.bedA : th.bedB, (z0 + z1) * 0.5);
      this.worldQuad(
        [-TRACK_HALF_W, 0, z0],
        [TRACK_HALF_W, 0, z0],
        [TRACK_HALF_W, 0, z1],
        [-TRACK_HALF_W, 0, z1],
        bedCol
      );

      // Raised concrete side curbs
      const curbTop = fogColor(even ? th.curbA : th.curbB, (z0 + z1) * 0.5);
      const curbSide = fogColor(even ? th.curbB : th.bedB, (z0 + z1) * 0.5);
      // Left curb
      this.worldQuad([-CURB_OUTER_W, 0.35, z0], [-TRACK_HALF_W, 0.35, z0], [-TRACK_HALF_W, 0.35, z1], [-CURB_OUTER_W, 0.35, z1], curbTop);
      this.worldQuad([-TRACK_HALF_W, 0, z0], [-TRACK_HALF_W, 0.35, z0], [-TRACK_HALF_W, 0.35, z1], [-TRACK_HALF_W, 0, z1], curbSide);
      // Right curb
      this.worldQuad([TRACK_HALF_W, 0.35, z0], [CURB_OUTER_W, 0.35, z0], [CURB_OUTER_W, 0.35, z1], [TRACK_HALF_W, 0.35, z1], curbTop);
      this.worldQuad([TRACK_HALF_W, 0, z0], [TRACK_HALF_W, 0.35, z0], [TRACK_HALF_W, 0.35, z1], [TRACK_HALF_W, 0, z1], curbSide);

      // Retaining city walls colored by active zone!
      const wallColL = fogColor(even ? th.wallLA : th.wallLB, (z0 + z1) * 0.5);
      const wallColR = fogColor(even ? th.wallRA : th.wallRB, (z0 + z1) * 0.5);
      const wallH = 3.5;
      this.worldQuad([-CURB_OUTER_W, 0.35, z0], [-CURB_OUTER_W, wallH, z0], [-CURB_OUTER_W, wallH, z1], [-CURB_OUTER_W, 0.35, z1], wallColL);
      this.worldQuad([CURB_OUTER_W, 0.35, z0], [CURB_OUTER_W, wallH, z0], [CURB_OUTER_W, wallH, z1], [CURB_OUTER_W, 0.35, z1], wallColR);

      // Painted street-art / neon panel on wall
      const panelIdx = Math.floor((z + distance + 0.01) / segLen);
      if (panelIdx % 4 === 1) {
        const poster = fogColor(panelIdx % 8 === 1 ? th.posterA : th.posterB, (z0 + z1) * 0.5);
        this.worldQuad([-CURB_OUTER_W + 0.03, 1.0, z0 + 0.5], [-CURB_OUTER_W + 0.03, 2.7, z0 + 0.5], [-CURB_OUTER_W + 0.03, 2.7, z1 - 0.5], [-CURB_OUTER_W + 0.03, 1.0, z1 - 0.5], poster);
        this.worldQuad([CURB_OUTER_W - 0.03, 1.0, z0 + 0.5], [CURB_OUTER_W - 0.03, 2.7, z0 + 0.5], [CURB_OUTER_W - 0.03, 2.7, z1 - 0.5], [CURB_OUTER_W - 0.03, 1.0, z1 - 0.5], fogColor(th.posterR, (z0 + z1) * 0.5));
      }

      // Top coping trim
      const trimCol = fogColor(th.isNight > 0.5 ? "#5c6bc0" : "#e9ecef", (z0 + z1) * 0.5);
      this.worldQuad([-CURB_OUTER_W - 0.2, wallH, z0], [-CURB_OUTER_W + 0.25, wallH, z0], [-CURB_OUTER_W + 0.25, wallH, z1], [-CURB_OUTER_W - 0.2, wallH, z1], trimCol);
      this.worldQuad([CURB_OUTER_W - 0.25, wallH, z0], [CURB_OUTER_W + 0.2, wallH, z0], [CURB_OUTER_W + 0.2, wallH, z1], [CURB_OUTER_W - 0.25, wallH, z1], trimCol);
    }

    // Wooden sleepers across all 3 lanes
    const tieStep = 2.0;
    const tieOffset = distance % tieStep;
    for (let z = -tieOffset; z < 84; z += tieStep) {
      if (z < zNear) continue;
      const tieCol = fogColor("#593f2b", z, 36, 92);
      for (let lane = -1; lane <= 1; lane++) {
        const lx = lane * LANE_WIDTH;
        this.worldQuad(
          [lx - 1.05, 0.01, z],
          [lx + 1.05, 0.01, z],
          [lx + 1.05, 0.01, z + 0.42],
          [lx - 1.05, 0.01, z + 0.42],
          tieCol
        );
      }
    }

    // Steel rails (2 per lane)
    for (let lane = -1; lane <= 1; lane++) {
      const lx = lane * LANE_WIDTH;
      for (const side of [-0.74, 0.74]) {
        this.worldQuad(
          [lx + side - 0.09, 0.03, zNear],
          [lx + side + 0.09, 0.03, zNear],
          [lx + side + 0.09, 0.03, FAR_Z],
          [lx + side - 0.09, 0.03, FAR_Z],
          "#c7d2dc"
        );
        this.worldQuad(
          [lx + side - 0.03, 0.035, zNear],
          [lx + side + 0.03, 0.035, zNear],
          [lx + side + 0.03, 0.035, FAR_Z],
          [lx + side - 0.03, 0.035, FAR_Z],
          "#ffffff"
        );
      }
    }

    // Yellow safety lane divider dots along curb edges
    for (let z = -tieOffset; z < 72; z += 4) {
      if (z < zNear) continue;
      const yc = fogColor("#ffd43b", z, 34, 80);
      this.worldQuad([-TRACK_HALF_W - 0.35, 0.36, z], [-TRACK_HALF_W - 0.1, 0.36, z], [-TRACK_HALF_W - 0.1, 0.36, z + 1.3], [-TRACK_HALF_W - 0.35, 0.36, z + 1.3], yc);
      this.worldQuad([TRACK_HALF_W + 0.1, 0.36, z], [TRACK_HALF_W + 0.35, 0.36, z], [TRACK_HALF_W + 0.35, 0.36, z + 1.3], [TRACK_HALF_W + 0.1, 0.36, z + 1.3], yc);
    }
  }

  drawSingleGantry(z) {
    const th = this.theme || WORLD_THEMES[0];
    const poleCol = fogColor(th.isNight > 0.5 ? "#1f2b4d" : "#334e68", z, 44, FAR_Z);
    const beamCol = fogColor(th.isNight > 0.5 ? "#2e3f6e" : "#486581", z, 44, FAR_Z);
    const signCol = th.lampGlow > 0.35 ? "#69db7c" : fogColor("#2b8a3e", z, 44, FAR_Z);
    // Left and right steel masts
    this.worldQuad([-CURB_OUTER_W + 0.15, 0.3, z], [-CURB_OUTER_W + 0.52, 0.3, z], [-CURB_OUTER_W + 0.52, 7.6, z], [-CURB_OUTER_W + 0.15, 7.6, z], poleCol);
    this.worldQuad([CURB_OUTER_W - 0.52, 0.3, z], [CURB_OUTER_W - 0.15, 0.3, z], [CURB_OUTER_W - 0.15, 7.6, z], [CURB_OUTER_W - 0.52, 7.6, z], poleCol);
    // Crossbeam
    this.worldQuad([-CURB_OUTER_W, 7.1, z], [CURB_OUTER_W, 7.1, z], [CURB_OUTER_W, 7.65, z], [-CURB_OUTER_W, 7.65, z], beamCol);
    // Overhead signal lights per lane (glowing warmly at sunset/night)
    for (let lane = -1; lane <= 1; lane++) {
      const lx = lane * LANE_WIDTH;
      const p = this.project(lx, 6.75, z);
      if (p) {
        if (th.lampGlow > 0.15 && z < 80) {
          const rGlow = Math.max(6, 0.65 * p.s);
          const lg = this.ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rGlow);
          lg.addColorStop(0, `rgba(105, 219, 124, ${0.55 * th.lampGlow})`);
          lg.addColorStop(1, "rgba(105, 219, 124, 0)");
          this.ctx.fillStyle = lg;
          this.ctx.beginPath();
          this.ctx.arc(p.x, p.y, rGlow, 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.fillStyle = poleCol;
        this.ctx.fillRect(p.x - 0.36 * p.s, p.y - 0.25 * p.s, 0.72 * p.s, 0.5 * p.s);
        this.ctx.fillStyle = signCol;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, Math.max(1.5, 0.16 * p.s), 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }

  drawShadows(state) {
    const c = this.ctx;
    const p = state.player;
    const groundY = p.supportY + 0.04;
    const sp = this.project(p.x, groundY, 0.05);
    if (sp) {
      const airScale = clamp(1 - (p.y - p.supportY) * 0.13, 0.35, 1);
      c.fillStyle = `rgba(10, 18, 30, ${0.42 * airScale})`;
      c.beginPath();
      c.ellipse(sp.x, sp.y, 0.62 * sp.s * airScale, 0.2 * sp.s * airScale, 0, 0, Math.PI * 2);
      c.fill();
    }

    if (state.mode !== "menu" && state.guard.dist > 0.25) {
      const gx = state.guard.x + (state.player.targetLane > 0 ? -0.78 : 0.78);
      const gp = this.project(gx, 0.04, -state.guard.dist);
      if (gp) {
        c.fillStyle = "rgba(10, 18, 30, 0.34)";
        c.beginPath();
        c.ellipse(gp.x, gp.y, 0.52 * gp.s, 0.16 * gp.s, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  drawTrain(ob, time) {
    const theme = TRAIN_THEMES[ob.theme] || TRAIN_THEMES.blue;
    const cx = ob.lane * LANE_WIDTH;
    const xL = cx - TRAIN_HALF_W;
    const xR = cx + TRAIN_HALF_W;
    const z0 = Math.max(this.camZ + 0.5, ob.zStart);
    const z1 = Math.min(FAR_Z, ob.zEnd);
    if (z1 <= z0) return;

    const midZ = (z0 + z1) * 0.5;
    const roofCol = fogColor(theme.roof, midZ);
    const sideCol = fogColor(theme.side, midZ);
    const stripeCol = fogColor(theme.stripe, midZ);
    const frontCol = fogColor(theme.front, z0);
    const signCol = fogColor(theme.sign, z0);
    const underCol = fogColor("#1f2933", midZ);

    // Dark undercarriage shadow
    this.worldQuad([xL + 0.08, 0.02, z0], [xR - 0.08, 0.02, z0], [xR - 0.08, 0.02, z1], [xL + 0.08, 0.02, z1], "rgba(12,18,26,0.5)");

    // Draw visible inner side face depending on camera X
    if (this.camX < xL) {
      this.worldQuad([xL, 0.32, z0], [xL, TRAIN_HEIGHT - 0.15, z0], [xL, TRAIN_HEIGHT - 0.15, z1], [xL, 0.32, z1], sideCol, "#0e1d2e", 1);
      this.worldQuad([xL - 0.01, 1.05, z0], [xL - 0.01, 1.38, z0], [xL - 0.01, 1.38, z1], [xL - 0.01, 1.05, z1], stripeCol);
      this.worldQuad([xL, 0.05, z0], [xL, 0.34, z0], [xL, 0.34, z1], [xL, 0.05, z1], underCol);
      // Side windows
      const winCol = fogColor("#a5d8ff", midZ);
      for (let wz = ob.zStart + 1.4; wz < ob.zEnd - 1.2; wz += 2.6) {
        if (wz < z0 || wz + 1.7 > z1) continue;
        this.worldQuad([xL - 0.02, 1.62, wz], [xL - 0.02, 2.38, wz], [xL - 0.02, 2.38, wz + 1.65], [xL - 0.02, 1.62, wz + 1.65], winCol, "#132236", 1);
      }
    } else if (this.camX > xR) {
      this.worldQuad([xR, 0.32, z0], [xR, TRAIN_HEIGHT - 0.15, z0], [xR, TRAIN_HEIGHT - 0.15, z1], [xR, 0.32, z1], sideCol, "#0e1d2e", 1);
      this.worldQuad([xR + 0.01, 1.05, z0], [xR + 0.01, 1.38, z0], [xR + 0.01, 1.38, z1], [xR + 0.01, 1.05, z1], stripeCol);
      this.worldQuad([xR, 0.05, z0], [xR, 0.34, z0], [xR, 0.34, z1], [xR, 0.05, z1], underCol);
      const winCol = fogColor("#a5d8ff", midZ);
      for (let wz = ob.zStart + 1.4; wz < ob.zEnd - 1.2; wz += 2.6) {
        if (wz < z0 || wz + 1.7 > z1) continue;
        this.worldQuad([xR + 0.02, 1.62, wz], [xR + 0.02, 2.38, wz], [xR + 0.02, 2.38, wz + 1.65], [xR + 0.02, 1.62, wz + 1.65], winCol, "#132236", 1);
      }
    }

    // Roof top surface
    this.worldQuad([xL, TRAIN_HEIGHT, z0], [xR, TRAIN_HEIGHT, z0], [xR, TRAIN_HEIGHT, z1], [xL, TRAIN_HEIGHT, z1], roofCol, "rgba(255,255,255,0.45)", 1);
    // Subtle raised center strip & AC vents
    const roofTrim = fogColor("#e9ecef", midZ);
    this.worldQuad([xL + 0.3, TRAIN_HEIGHT + 0.01, z0 + 0.4], [xR - 0.3, TRAIN_HEIGHT + 0.01, z0 + 0.4], [xR - 0.3, TRAIN_HEIGHT + 0.01, z1 - 0.4], [xL + 0.3, TRAIN_HEIGHT + 0.01, z1 - 0.4], "rgba(255,255,255,0.22)");
    for (let az = ob.zStart + 2.5; az < ob.zEnd - 2.2; az += 5.5) {
      if (az < z0 || az + 1.4 > z1) continue;
      this.worldQuad([cx - 0.45, TRAIN_HEIGHT + 0.08, az], [cx + 0.45, TRAIN_HEIGHT + 0.08, az], [cx + 0.45, TRAIN_HEIGHT + 0.08, az + 1.4], [cx - 0.45, TRAIN_HEIGHT + 0.08, az + 1.4], roofTrim);
    }

    // Front face (facing camera)
    if (ob.zStart >= this.camZ + 0.5) {
      this.worldQuad([xL, 0.32, z0], [xR, 0.32, z0], [xR, TRAIN_HEIGHT, z0], [xL, TRAIN_HEIGHT, z0], frontCol, "#102033", 1.2);
      // Lower bumper
      this.worldQuad([xL - 0.03, 0.14, z0], [xR + 0.03, 0.14, z0], [xR + 0.03, 0.45, z0], [xL - 0.03, 0.45, z0], underCol);
      // Bold stripe
      this.worldQuad([xL, 1.05, z0 - 0.01], [xR, 1.05, z0 - 0.01], [xR, 1.38, z0 - 0.01], [xL, 1.38, z0 - 0.01], stripeCol);
      // Destination sign
      this.worldQuad([xL + 0.32, 2.52, z0 - 0.01], [xR - 0.32, 2.52, z0 - 0.01], [xR - 0.32, 2.8, z0 - 0.01], [xL + 0.32, 2.8, z0 - 0.01], signCol);
      // Split windshield
      const glass = fogColor("#c5f6fa", z0);
      this.worldQuad([xL + 0.16, 1.56, z0 - 0.01], [cx - 0.07, 1.56, z0 - 0.01], [cx - 0.07, 2.38, z0 - 0.01], [xL + 0.16, 2.38, z0 - 0.01], glass, "#122033", 1.2);
      this.worldQuad([cx + 0.07, 1.56, z0 - 0.01], [xR - 0.16, 1.56, z0 - 0.01], [xR - 0.16, 2.38, z0 - 0.01], [cx + 0.07, 2.38, z0 - 0.01], glass, "#122033", 1.2);
      // Diagonal windshield glint
      this.worldQuad([xL + 0.25, 1.65, z0 - 0.02], [xL + 0.44, 1.65, z0 - 0.02], [cx - 0.15, 2.3, z0 - 0.02], [cx - 0.35, 2.3, z0 - 0.02], "rgba(255,255,255,0.42)");

      // Headlights (bright pulsing warm glow if moving!)
      const isMoving = ob.moving;
      const pulse = isMoving ? 0.78 + 0.22 * Math.sin(time * 22) : 0.9;
      for (const lx of [xL + 0.34, xR - 0.34]) {
        const hp = this.project(lx, 0.76, z0 - 0.02);
        if (!hp) continue;
        if (isMoving) {
          const glow = this.ctx.createRadialGradient(hp.x, hp.y, 1, hp.x, hp.y, Math.max(8, 0.75 * hp.s));
          glow.addColorStop(0, `rgba(255, 245, 175, ${0.9 * pulse})`);
          glow.addColorStop(0.45, `rgba(255, 200, 70, ${0.38 * pulse})`);
          glow.addColorStop(1, "rgba(255, 200, 70, 0)");
          this.ctx.fillStyle = glow;
          this.ctx.beginPath();
          this.ctx.arc(hp.x, hp.y, Math.max(8, 0.75 * hp.s), 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.fillStyle = isMoving ? "#fff9db" : "#ffe066";
        this.ctx.strokeStyle = "#18283b";
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(hp.x, hp.y, Math.max(2, 0.18 * hp.s), 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
      }
      // Subtle oncoming rail-warning chevrons right in front of moving trains
      if (isMoving && ob.zStart < 72 && ob.zStart > 4) {
        const blink = Math.sin(time * 26) > 0;
        const chevCol = blink ? "rgba(255, 90, 90, 0.72)" : "rgba(255, 212, 59, 0.5)";
        this.worldQuad([xL + 0.25, 0.06, z0 - 2.2], [xR - 0.25, 0.06, z0 - 2.2], [xR - 0.25, 0.06, z0 - 0.4], [xL + 0.25, 0.06, z0 - 0.4], chevCol);
      }
    }
  }

  drawRamp(ob) {
    const cx = ob.lane * LANE_WIDTH;
    const xL = cx - TRAIN_HALF_W;
    const xR = cx + TRAIN_HALF_W;
    const z0 = Math.max(this.camZ + 0.4, ob.zStart);
    const z1 = ob.zEnd;
    if (z1 <= z0) return;
    const t0 = (z0 - ob.zStart) / (ob.zEnd - ob.zStart);
    const y0 = t0 * TRAIN_HEIGHT;

    const baseCol = fogColor("#f59f00", (z0 + z1) * 0.5);
    const sideCol = fogColor("#d9480f", (z0 + z1) * 0.5);
    // Ramp deck
    this.worldQuad([xL, y0, z0], [xR, y0, z0], [xR, TRAIN_HEIGHT, z1], [xL, TRAIN_HEIGHT, z1], baseCol, "#5c2b00", 1.2);
    // Side walls of ramp
    if (this.camX < xL) {
      this.worldQuad([xL, 0, z0], [xL, y0, z0], [xL, TRAIN_HEIGHT, z1], [xL, 0, z1], sideCol);
    } else if (this.camX > xR) {
      this.worldQuad([xR, 0, z0], [xR, y0, z0], [xR, TRAIN_HEIGHT, z1], [xR, 0, z1], sideCol);
    }
    // High-contrast chevron stripes guiding runner up
    for (let i = 0; i < 4; i++) {
      const f0 = i / 4 + 0.05;
      const f1 = f0 + 0.1;
      const sz0 = ob.zStart + (ob.zEnd - ob.zStart) * f0;
      const sz1 = ob.zStart + (ob.zEnd - ob.zStart) * f1;
      if (sz1 < z0) continue;
      const sy0 = f0 * TRAIN_HEIGHT + 0.02;
      const sy1 = f1 * TRAIN_HEIGHT + 0.02;
      this.worldQuad([xL + 0.16, sy0, sz0], [xR - 0.16, sy0, sz0], [xR - 0.16, sy1, sz1], [xL + 0.16, sy1, sz1], fogColor("#fff9db", sz0));
    }
  }

  drawLowBarrier(ob) {
    const cx = ob.lane * LANE_WIDTH;
    const z = ob.zStart;
    if (z < this.camZ + 0.5) return;
    const xL = cx - 1.0;
    const xR = cx + 1.0;
    const postCol = fogColor("#343a40", z);
    const barCol = fogColor("#ff4d4f", z);
    const stripeCol = fogColor("#ffffff", z);

    // Steel legs
    this.worldQuad([xL + 0.1, 0, z], [xL + 0.28, 0, z], [xL + 0.28, 1.22, z], [xL + 0.1, 1.22, z], postCol);
    this.worldQuad([xR - 0.28, 0, z], [xR - 0.1, 0, z], [xR - 0.1, 1.22, z], [xR - 0.28, 1.22, z], postCol);
    // Main striped warning plank (jump over!)
    this.worldQuad([xL, 0.58, z], [xR, 0.58, z], [xR, 1.18, z], [xL, 1.18, z], barCol, "#1c1c1c", 1);
    for (let i = 0; i < 4; i++) {
      const sx = xL + 0.14 + i * 0.46;
      this.worldQuad([sx, 0.59, z - 0.01], [sx + 0.22, 0.59, z - 0.01], [sx + 0.34, 1.17, z - 0.01], [sx + 0.12, 1.17, z - 0.01], stripeCol);
    }
    // Top cap
    this.worldQuad([xL, 1.18, z], [xR, 1.18, z], [xR, 1.22, z + 0.2], [xL, 1.22, z + 0.2], fogColor("#ff8787", z));
  }

  drawHighBarrier(ob) {
    const cx = ob.lane * LANE_WIDTH;
    const z = ob.zStart;
    if (z < this.camZ + 0.5) return;
    const xL = cx - 1.05;
    const xR = cx + 1.05;
    const postCol = fogColor("#2b3a4a", z);
    const signCol = fogColor("#fcc419", z);
    const redCol = fogColor("#e03131", z);

    // Tall outer legs (clear gap underneath to roll through!)
    this.worldQuad([xL, 0, z], [xL + 0.18, 0, z], [xL + 0.18, 2.75, z], [xL, 2.75, z], postCol);
    this.worldQuad([xR - 0.18, 0, z], [xR, 0, z], [xR, 2.75, z], [xR - 0.18, 2.75, z], postCol);
    // Overhead warning board (bottom at y = 1.26)
    this.worldQuad([xL - 0.04, 1.26, z], [xR + 0.04, 1.26, z], [xR + 0.04, 2.38, z], [xL - 0.04, 2.38, z], signCol, "#1c1c1c", 1.2);
    this.worldQuad([xL + 0.1, 1.38, z - 0.01], [xR - 0.1, 1.38, z - 0.01], [xR - 0.1, 1.56, z - 0.01], [xL + 0.1, 1.56, z - 0.01], redCol);
    this.worldQuad([xL + 0.1, 2.08, z - 0.01], [xR - 0.1, 2.08, z - 0.01], [xR - 0.1, 2.26, z - 0.01], [xL + 0.1, 2.26, z - 0.01], redCol);

    // Crisp down-arrow hint right on the sign
    const pMid = this.project(cx, 1.82, z - 0.02);
    if (pMid && pMid.s > 16) {
      const c = this.ctx;
      const r = 0.22 * pMid.s;
      c.fillStyle = "#122033";
      c.beginPath();
      c.moveTo(pMid.x - r, pMid.y - r * 0.45);
      c.lineTo(pMid.x + r, pMid.y - r * 0.45);
      c.lineTo(pMid.x, pMid.y + r * 0.72);
      c.closePath();
      c.fill();
    }
  }

  drawTallBarrier(ob) {
    const cx = ob.lane * LANE_WIDTH;
    const z = ob.zStart;
    if (z < this.camZ + 0.5) return;
    const xL = cx - 1.02;
    const xR = cx + 1.02;
    const col = fogColor("#e03131", z);
    const stripe = fogColor("#fff9db", z);
    this.worldQuad([xL, 0, z], [xR, 0, z], [xR, 2.25, z], [xL, 2.25, z], col, "#221", 1.2);
    this.worldQuad([xL + 0.14, 0.35, z - 0.01], [xR - 0.14, 0.35, z - 0.01], [xR - 0.14, 0.85, z - 0.01], [xL + 0.14, 0.85, z - 0.01], stripe);
    this.worldQuad([xL + 0.14, 1.35, z - 0.01], [xR - 0.14, 1.35, z - 0.01], [xR - 0.14, 1.85, z - 0.01], [xL + 0.14, 1.85, z - 0.01], stripe);
  }

  drawCoin(coin, time) {
    const bob = Math.sin(time * 4.5 + coin.phase) * 0.12;
    const p = this.project(coin.x, coin.y + bob, coin.z);
    if (!p) return;
    const r = Math.max(2.5, 0.36 * p.s);
    const spin = Math.cos(time * 5.2 + coin.phase);
    const rx = Math.max(r * 0.24, Math.abs(spin) * r);
    const c = this.ctx;

    c.save();
    // Subtle outer glow on close coins
    if (coin.z < 30) {
      c.fillStyle = "rgba(255, 224, 102, 0.22)";
      c.beginPath();
      c.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
      c.fill();
    }
    // Rim thickness
    c.fillStyle = "#d97706";
    c.beginPath();
    c.ellipse(p.x + (spin >= 0 ? -r * 0.12 : r * 0.12), p.y, rx, r, 0, 0, Math.PI * 2);
    c.fill();
    // Bright face
    const g = c.createRadialGradient(p.x - rx * 0.3, p.y - r * 0.3, 1, p.x, p.y, r);
    g.addColorStop(0, "#fff9c4");
    g.addColorStop(0.55, "#ffd43b");
    g.addColorStop(1, "#f08c00");
    c.fillStyle = g;
    c.strokeStyle = "#fff3bf";
    c.lineWidth = Math.max(0.8, r * 0.1);
    c.beginPath();
    c.ellipse(p.x, p.y, rx, r, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Inner star/shine line
    if (rx > r * 0.45 && r > 6) {
      c.fillStyle = "#fff8dc";
      c.beginPath();
      c.ellipse(p.x - rx * 0.2, p.y - r * 0.12, rx * 0.2, r * 0.42, -0.25, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  drawPowerup(pu, time) {
    const bob = Math.sin(time * 4 + pu.phase) * 0.22;
    const p = this.project(pu.x, pu.y + bob, pu.z);
    if (!p) return;
    const r = Math.max(5, 0.58 * p.s);
    const c = this.ctx;

    const styles = {
      magnet: { bg: "#ff4d4f", ring: "#ffd43b", glyph: "U" },
      sneakers: { bg: "#20c997", ring: "#c3fae8", glyph: "↑" },
      multiplier: { bg: "#fcc419", ring: "#fff9db", glyph: "2×" },
      jetpack: { bg: "#339af0", ring: "#ff922b", glyph: "⚡" },
      board: { bg: "#9775fa", ring: "#e5dbff", glyph: "◆" },
    };
    const st = styles[pu.kind] || styles.magnet;

    c.save();
    // Pulsing halo
    const halo = r * (1.35 + 0.18 * Math.sin(time * 7));
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.beginPath();
    c.arc(p.x, p.y, halo, 0, Math.PI * 2);
    c.fill();

    // Main token circle
    c.fillStyle = st.bg;
    c.strokeStyle = st.ring;
    c.lineWidth = Math.max(1.8, r * 0.16);
    c.beginPath();
    c.arc(p.x, p.y, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Crisp symbol
    c.fillStyle = pu.kind === "multiplier" ? "#122033" : "#fff";
    c.font = `900 ${Math.max(9, Math.round(r * 1.05))}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(st.glyph, p.x, p.y + 1);
    c.restore();
  }

  _capsule(x1, y1, x2, y2, thickness, fill, stroke = "#0e1d30", lw = 1.4) {
    const c = this.ctx;
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    if (stroke && lw > 0) {
      c.strokeStyle = stroke;
      c.lineWidth = thickness + lw * 2;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
    }
    c.strokeStyle = fill;
    c.lineWidth = thickness;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.restore();
  }

  _drawSneaker(x, y, s, shoeCol, soleCol, scale, showSoleAmount, tilt = 0) {
    const c = this.ctx;
    const sc = s * scale;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);

    // Upper shoe body
    c.fillStyle = shoeCol;
    c.strokeStyle = "#0e1d30";
    c.lineWidth = Math.max(1.2, 0.032 * s);
    c.beginPath();
    c.ellipse(0, 0, 0.13 * sc, (0.1 + 0.055 * showSoleAmount) * sc, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Heel counter highlight
    c.fillStyle = "rgba(255,255,255,0.65)";
    c.beginPath();
    c.ellipse(0, -0.025 * sc, 0.08 * sc, 0.035 * sc, 0, 0, Math.PI * 2);
    c.fill();

    // When kicking back, show the sneaker bottom sole facing the camera (classic rear-view run illusion!)
    if (showSoleAmount > 0.18) {
      c.fillStyle = "#f8f9fa";
      c.strokeStyle = "#0e1d30";
      c.lineWidth = Math.max(0.9, 0.024 * s);
      const sy = (0.045 + showSoleAmount * 0.055) * sc;
      const sh = (0.06 + showSoleAmount * 0.075) * sc;
      c.beginPath();
      c.ellipse(0, sy, 0.115 * sc, sh, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Tread grooves
      c.fillStyle = soleCol;
      c.fillRect(-0.07 * sc, sy - sh * 0.35, 0.14 * sc, sh * 0.24);
      c.fillRect(-0.06 * sc, sy + sh * 0.12, 0.12 * sc, sh * 0.22);
    } else {
      // Flat white midsole at bottom when planted on ground
      c.fillStyle = "#f8f9fa";
      c.fillRect(-0.11 * sc, 0.055 * sc, 0.22 * sc, 0.042 * sc);
    }
    c.restore();
  }

  _drawBoard(board, s, time, vx, lw) {
    const c = this.ctx;
    const hoverY = Math.sin(time * 10) * 0.055 * s;

    // Thruster glow under board/skis
    const bg = c.createRadialGradient(0, -0.05 * s + hoverY, 2, 0, -0.05 * s + hoverY, 1.0 * s);
    bg.addColorStop(0, board.glow);
    bg.addColorStop(1, "rgba(0, 0, 0, 0)");
    c.fillStyle = bg;
    c.beginPath();
    c.ellipse(0, -0.02 * s + hoverY, 1.02 * s, 0.28 * s, 0, 0, Math.PI * 2);
    c.fill();

    c.save();
    c.translate(0, hoverY);
    c.rotate(clamp(vx * 0.022, -0.2, 0.2));
    c.lineWidth = Math.max(1.4, lw);
    c.strokeStyle = board.edge;

    if (board.shape === "ski") {
      // Twin Alpine Snow Skis with upturned curved tips & red bindings!
      for (const side of [-1, 1]) {
        const sx = side * 0.24 * s;
        // Ski body
        c.fillStyle = board.deck;
        c.beginPath();
        c.roundRect(sx - 0.1 * s, -0.17 * s, 0.2 * s, 0.2 * s, 0.06 * s);
        c.fill();
        c.stroke();
        // Curved ski tail / tip stripe
        c.fillStyle = board.edge;
        c.fillRect(sx - 0.075 * s, -0.15 * s, 0.15 * s, 0.045 * s);
        // Red binding clamp
        c.fillStyle = board.accent;
        c.beginPath();
        c.roundRect(sx - 0.08 * s, -0.095 * s, 0.16 * s, 0.075 * s, 0.025 * s);
        c.fill();
      }
      // Subtle snow spray arcs beside skis
      c.fillStyle = "rgba(231, 245, 255, 0.72)";
      c.beginPath();
      c.arc(-0.38 * s, -0.02 * s, 0.07 * s, 0, Math.PI * 2);
      c.arc(0.38 * s, -0.02 * s, 0.07 * s, 0, Math.PI * 2);
      c.fill();
    } else if (board.shape === "surf") {
      // Longer curved surfboard cruiser
      c.fillStyle = board.deck;
      c.beginPath();
      c.ellipse(0, -0.09 * s, 0.7 * s, 0.145 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = board.accent;
      c.beginPath();
      c.ellipse(0, -0.09 * s, 0.42 * s, 0.06 * s, 0, 0, Math.PI * 2);
      c.fill();
      // Dual tail fins
      c.fillStyle = board.edge;
      c.fillRect(-0.26 * s, -0.02 * s, 0.06 * s, 0.08 * s);
      c.fillRect(0.2 * s, -0.02 * s, 0.06 * s, 0.08 * s);
    } else if (board.shape === "bolt") {
      // Angular sharp pro deck with lightning stripe
      c.fillStyle = board.deck;
      c.beginPath();
      c.moveTo(-0.62 * s, -0.09 * s);
      c.lineTo(-0.38 * s, -0.21 * s);
      c.lineTo(0.38 * s, -0.21 * s);
      c.lineTo(0.62 * s, -0.09 * s);
      c.lineTo(0.38 * s, 0.02 * s);
      c.lineTo(-0.38 * s, 0.02 * s);
      c.closePath();
      c.fill();
      c.stroke();
      // Lightning bolt accent
      c.fillStyle = board.accent;
      c.beginPath();
      c.moveTo(-0.18 * s, -0.15 * s);
      c.lineTo(0.14 * s, -0.15 * s);
      c.lineTo(0.02 * s, -0.09 * s);
      c.lineTo(0.22 * s, -0.04 * s);
      c.lineTo(-0.12 * s, -0.04 * s);
      c.lineTo(-0.02 * s, -0.095 * s);
      c.closePath();
      c.fill();
    } else if (board.shape === "wing") {
      // Futuristic swept twin-wing glider
      c.fillStyle = board.deck;
      c.beginPath();
      c.moveTo(-0.74 * s, -0.14 * s);
      c.lineTo(-0.22 * s, -0.19 * s);
      c.lineTo(0.22 * s, -0.19 * s);
      c.lineTo(0.74 * s, -0.14 * s);
      c.lineTo(0.52 * s, 0.0 * s);
      c.lineTo(-0.52 * s, 0.0 * s);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = board.accent;
      c.beginPath();
      c.ellipse(0, -0.095 * s, 0.34 * s, 0.055 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(-0.58 * s, -0.07 * s, 0.05 * s, 0, Math.PI * 2);
      c.arc(0.58 * s, -0.07 * s, 0.05 * s, 0, Math.PI * 2);
      c.fill();
    } else {
      // Classic sleek hoverboard deck
      c.fillStyle = board.deck;
      c.beginPath();
      c.ellipse(0, -0.09 * s, 0.58 * s, 0.145 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = board.accent;
      c.beginPath();
      c.ellipse(0, -0.09 * s, 0.3 * s, 0.068 * s, 0, 0, Math.PI * 2);
      c.fill();
    }

    c.restore();
  }

  drawPlayer(player, time, mode, previewBoard = false) {
    const p = this.project(player.x, player.y, 0.05);
    if (!p) return;
    const s = p.s;
    const c = this.ctx;

    const ch = getCharById(player.charId);
    const board = getBoardById(player.boardId);

    const phase = Number.isFinite(player.runPhase) ? player.runPhase : time * 13;
    const isRolling = player.rollTimer > 0;
    const isAir = player.y > player.supportY + 0.15;
    const isJet = player.jetpackTimer > 0;
    const hasBoard = player.hoverboardTimer > 0 || (mode === "menu" && previewBoard);
    const hasShoes = player.sneakersTimer > 0 || (player.hoverboardTimer > 0 && board.superJump);
    const hasMagnet = player.magnetTimer > 0 || (player.hoverboardTimer > 0 && board.magnet);
    const squash = player.squash || 0;
    const isMenu = mode === "menu";

    const lw = Math.max(1.2, 0.03 * s);
    const shoeCol = hasShoes ? "#20c997" : ch.shoe;
    const soleCol = hasShoes ? "#087f5b" : ch.sole;
    const shoeScale = hasShoes ? 1.28 : 1.0;

    c.save();
    c.translate(p.x, p.y);

    // Selected Hoverboard / Ski Board underneath feet
    if (hasBoard) {
      this._drawBoard(board, s, time, player.vx, lw);
    }

    // Magnet aura ring when active (power-up or board/surf magnet skill)
    if (hasMagnet) {
      c.strokeStyle = "rgba(255, 107, 107, 0.58)";
      c.lineWidth = Math.max(1.5, 0.05 * s);
      const mr = (0.98 + Math.sin(time * 12) * 0.1) * s;
      c.beginPath();
      c.arc(0, -1.0 * s, mr, 0, Math.PI * 2);
      c.stroke();
    }

    // Dodge banking lean + subtle hip sway + jump/landing squash-and-stretch
    const dodgeLean = clamp(player.vx * 0.024, -0.28, 0.28);
    const hipSway = isAir || hasBoard || isRolling ? 0 : Math.sin(phase) * 0.055 * s;
    const scaleY = 1 + squash * 0.22;
    const scaleX = 1 - squash * 0.16;

    // Post-stumble recovery flicker
    if (player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0 && !hasBoard) {
      c.globalAlpha = 0.6;
    }

    c.translate(hipSway, 0);
    c.rotate(dodgeLean);
    c.scale(scaleX, scaleY);

    // ─── FORWARD SOMERSAULT ROLL POSE ─────────────────────────────────────────
    if (isRolling) {
      const spin = time * 16;
      c.translate(0, -0.52 * s);
      c.rotate(spin);

      // Tucked hoodie back
      c.fillStyle = ch.hoodie;
      c.strokeStyle = "#0e1d30";
      c.lineWidth = lw * 1.15;
      c.beginPath();
      c.ellipse(0, -0.05 * s, 0.44 * s, 0.36 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Tucked backpack
      c.fillStyle = ch.pack;
      c.beginPath();
      c.roundRect(-0.24 * s, -0.34 * s, 0.48 * s, 0.28 * s, 0.09 * s);
      c.fill();
      c.stroke();

      // Tucked jeans knees peeking out on both sides
      for (const side of [-1, 1]) {
        this._capsule(side * 0.26 * s, 0.12 * s, side * 0.18 * s, 0.3 * s, 0.2 * s, ch.pants, "#0e1d30", lw * 0.9);
        this._drawSneaker(side * 0.18 * s, 0.35 * s, s, shoeCol, soleCol, 0.92, 0.7);
      }

      // Cap tucked at bottom of roll
      c.fillStyle = ch.cap;
      c.beginPath();
      c.arc(0, 0.06 * s, 0.22 * s, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.restore();
      return;
    }

    // ─── COMPUTE ARTICULATED GAIT ANGLES ──────────────────────────────────────
    const isRunning = !isAir && !hasBoard && !isJet;
    const strideBob = isRunning ? Math.abs(Math.sin(phase)) * 0.125 * s : hasBoard ? Math.sin(time * 9) * 0.03 * s : 0;
    const bob = isAir ? 0 : strideBob;
    const hipTilt = isRunning ? Math.sin(phase) * 0.065 : hasBoard ? 0.08 : 0;
    const shoulderTilt = isRunning ? -hipTilt * 1.15 : hasBoard ? -0.1 : 0;

    // Slight crouch when riding hoverboard or landing
    const crouchDrop = hasBoard ? 0.12 * s : Math.max(0, -squash) * 0.24 * s;
    const hipY = -0.82 * s - bob + crouchDrop;
    const shoulderY = -1.42 * s - bob * 1.05 + crouchDrop * 0.95;

    // Compute per-leg geometry: hip -> knee -> ankle (+ sole visibility on back-kick)
    const buildLeg = (side, legPhase) => {
      const hipX = side * 0.175 * s;
      const hy = hipY + side * hipTilt * 0.18 * s;

      if (isJet) {
        // Trailing heroic flying legs
        const flutter = Math.sin(time * 12 + side) * 0.06 * s;
        return {
          hipX, hy,
          kneeX: hipX + side * 0.03 * s,
          kneeY: hy + 0.36 * s,
          ankleX: hipX + side * 0.02 * s,
          ankleY: hy + 0.68 * s + flutter,
          depth: side * 0.1,
          sole: 0.72,
          scale: 0.96,
          tilt: side * 0.08,
        };
      }

      if (hasBoard) {
        // Stylish sideways surfer stance planted on board
        const front = side === 1;
        return {
          hipX: hipX + (front ? 0.05 * s : -0.05 * s),
          hy,
          kneeX: hipX + (front ? 0.22 * s : -0.16 * s),
          kneeY: hy + 0.33 * s,
          ankleX: front ? 0.26 * s : -0.22 * s,
          ankleY: -0.16 * s + Math.sin(time * 10) * 0.055 * s,
          depth: front ? 0.2 : -0.2,
          sole: 0.05,
          scale: 1.0,
          tilt: front ? 0.14 : -0.14,
        };
      }

      if (isAir) {
        // Dynamic athletic jump! Lead knee tucked high, trailing leg swept back showing sole
        const lead = side === -1;
        if (lead) {
          return {
            hipX, hy,
            kneeX: hipX - 0.12 * s,
            kneeY: hy + 0.24 * s,
            ankleX: hipX - 0.04 * s,
            ankleY: hy + 0.5 * s,
            depth: -0.5,
            sole: 0.18,
            scale: 0.94,
            tilt: -0.15,
          };
        }
        return {
          hipX, hy,
          kneeX: hipX + 0.07 * s,
          kneeY: hy + 0.34 * s,
          ankleX: hipX + 0.05 * s,
          ankleY: hy + 0.54 * s,
          depth: 0.8,
          sole: 0.92,
          scale: 1.06,
          tilt: 0.12,
        };
      }

      // Lifelike running stride viewed from behind!
      // sin(legPhase) > 0 => leg is pushing BACK toward camera (closer, bigger, heel kicks up showing sole)
      // sin(legPhase) < 0 => leg is swinging FORWARD down the track (farther, smaller, foreshortened)
      const swing = Math.sin(legPhase);
      const kick = Math.max(0, Math.sin(legPhase - 0.35)); // peak heel kick shortly after push-off
      const liftForward = Math.max(0, -swing) * 0.18 * s;

      const kneeDrop = 0.36 * s - kick * 0.09 * s - liftForward * 0.45;
      const kneeX = hipX + side * (0.045 + Math.abs(swing) * 0.03) * s;
      const kneeY = hy + kneeDrop;

      const calfDrop = 0.38 * s - kick * 0.26 * s - liftForward * 0.42;
      const ankleX = kneeX + side * (0.015 * s) - swing * side * 0.02 * s;
      const ankleY = Math.min(-0.08 * s, kneeY + calfDrop);

      return {
        hipX, hy,
        kneeX, kneeY,
        ankleX, ankleY,
        depth: swing, // positive = nearer to camera
        sole: clamp(kick * 1.15, 0, 1),
        scale: 0.9 + (swing + 1) * 0.09,
        tilt: side * (0.05 + kick * 0.09),
      };
    };

    const buildArm = (side, armPhase) => {
      const shX = side * 0.355 * s;
      const shY = shoulderY + side * shoulderTilt * 0.14 * s;

      if (isJet) {
        return {
          shX, shY,
          elbX: shX + side * 0.18 * s,
          elbY: shY + 0.2 * s,
          handX: shX + side * 0.12 * s,
          handY: shY + 0.42 * s,
          depth: 0,
        };
      }

      if (hasBoard) {
        // Arms outstretched like a skateboarder for balance
        const wave = Math.sin(time * 8 + side) * 0.08 * s;
        return {
          shX, shY,
          elbX: shX + side * 0.34 * s,
          elbY: shY + 0.05 * s + wave,
          handX: shX + side * 0.62 * s,
          handY: shY - 0.1 * s + wave * 1.4,
          depth: 0.1,
        };
      }

      if (isAir) {
        // Arms raised outward & slightly up in mid-air
        const up = side === -1 ? -0.18 * s : 0.1 * s;
        return {
          shX, shY,
          elbX: shX + side * 0.26 * s,
          elbY: shY - 0.05 * s + up,
          handX: shX + side * 0.36 * s,
          handY: shY - 0.32 * s + up,
          depth: 0.2,
        };
      }

      // Pumping sprint arms in natural opposition to legs
      // swing > 0 => elbow drives BACK toward camera (hand/elbow clearly visible!)
      // swing < 0 => arm pumps FORWARD past torso (tucked slightly inward, mostly hidden)
      const swing = Math.sin(armPhase);
      const elbX = shX + side * (0.14 + Math.max(0, swing) * 0.11) * s;
      const elbY = shY + (0.31 - Math.abs(swing) * 0.09) * s;
      const handX = elbX + side * (swing > 0 ? 0.05 : -0.12) * s;
      const handY = elbY + (swing > 0 ? -0.1 : -0.2) * s;

      return { shX, shY, elbX, elbY, handX, handY, depth: swing };
    };

    const leftLeg = buildLeg(-1, phase + Math.PI);
    const rightLeg = buildLeg(1, phase);
    // Natural cross-body opposition: right arm swings opposite right leg
    const leftArm = buildArm(-1, phase);
    const rightArm = buildArm(1, phase + Math.PI);

    const drawLeg = (leg, shade) => {
      const jeanTop = shade ? ch.pants : ch.pantsBright;
      const jeanBot = shade ? ch.pantsBot : ch.pants;
      // Thigh
      this._capsule(leg.hipX, leg.hy, leg.kneeX, leg.kneeY, 0.215 * s * leg.scale, jeanTop, "#0e1d30", lw);
      // Calf
      this._capsule(leg.kneeX, leg.kneeY, leg.ankleX, leg.ankleY, 0.175 * s * leg.scale, jeanBot, "#0e1d30", lw);
      // White ankle sock cuff
      c.fillStyle = "#f1f3f5";
      c.beginPath();
      c.arc(leg.ankleX, leg.ankleY - 0.02 * s, 0.08 * s * leg.scale, 0, Math.PI * 2);
      c.fill();
      // Articulated sneaker (with bottom sole visible when kicking back!)
      this._drawSneaker(leg.ankleX, leg.ankleY + 0.03 * s, s, shoeCol, soleCol, shoeScale * leg.scale, leg.sole, leg.tilt);
    };

    const drawArm = (arm, near) => {
      const sleeveCol = near ? ch.hoodie : ch.sleeveDark;
      // Upper hoodie sleeve
      this._capsule(arm.shX, arm.shY, arm.elbX, arm.elbY, 0.155 * s, sleeveCol, "#0e1d30", lw);
      // Forearm sleeve
      this._capsule(arm.elbX, arm.elbY, arm.handX, arm.handY, 0.132 * s, ch.sleeve, "#0e1d30", lw);
      // Wrist cuff
      c.fillStyle = ch.hoodieShade;
      c.beginPath();
      c.arc(arm.handX, arm.handY, 0.075 * s, 0, Math.PI * 2);
      c.fill();
      // Hand
      c.fillStyle = ch.skin;
      c.strokeStyle = "#0e1d30";
      c.lineWidth = lw * 0.85;
      c.beginPath();
      c.arc(arm.handX, arm.handY - 0.02 * s, 0.082 * s, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    };

    // 1. Far legs (depth <= 0) behind torso/pelvis
    const legsSorted = [leftLeg, rightLeg].sort((a, b) => a.depth - b.depth);
    const armsSorted = [leftArm, rightArm].sort((a, b) => a.depth - b.depth);

    if (legsSorted[0].depth < 0) drawLeg(legsSorted[0], true);
    if (armsSorted[0].depth < -0.15) drawArm(armsSorted[0], false);

    // 2. Pelvis / denim shorts waist band
    c.fillStyle = ch.pants;
    c.strokeStyle = "#0e1d30";
    c.lineWidth = lw;
    c.beginPath();
    c.roundRect(-0.27 * s, hipY - 0.08 * s, 0.54 * s, 0.24 * s, 0.1 * s);
    c.fill();
    c.stroke();

    // 3. Near/pushing leg drawn after pelvis so knee/sole pops crisply in foreground
    if (legsSorted[0].depth >= 0) drawLeg(legsSorted[0], true);
    drawLeg(legsSorted[1], false);

    // 4. Tapered athletic hoodie torso (with subtle shoulder tilt)
    const shL = { x: -0.35 * s, y: shoulderY - shoulderTilt * 0.14 * s };
    const shR = { x: 0.35 * s, y: shoulderY + shoulderTilt * 0.14 * s };
    const wsL = { x: -0.25 * s, y: hipY + 0.02 * s };
    const wsR = { x: 0.25 * s, y: hipY + 0.02 * s };

    c.fillStyle = ch.hoodie;
    c.strokeStyle = "#0e1d30";
    c.lineWidth = lw * 1.1;
    c.beginPath();
    c.moveTo(shL.x, shL.y);
    c.quadraticCurveTo(0, shoulderY - 0.1 * s, shR.x, shR.y);
    c.lineTo(wsR.x, wsR.y);
    c.quadraticCurveTo(0, hipY + 0.08 * s, wsL.x, wsL.y);
    c.closePath();
    c.fill();
    c.stroke();

    // Subtle hoodie shadow fold on torso sides
    c.fillStyle = "rgba(0, 0, 0, 0.18)";
    c.beginPath();
    c.moveTo(shR.x - 0.04 * s, shR.y + 0.05 * s);
    c.lineTo(wsR.x - 0.02 * s, wsR.y);
    c.lineTo(wsR.x - 0.15 * s, wsR.y);
    c.lineTo(shR.x - 0.18 * s, shR.y + 0.08 * s);
    c.closePath();
    c.fill();

    // Draped hoodie hood on upper back
    c.fillStyle = ch.sleeve;
    c.beginPath();
    c.ellipse(0, shoulderY + 0.02 * s, 0.25 * s, 0.14 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Backpack straps over shoulders
    c.strokeStyle = "#343a40";
    c.lineWidth = Math.max(2, 0.055 * s);
    c.beginPath();
    c.moveTo(-0.22 * s, shoulderY + 0.02 * s);
    c.lineTo(-0.26 * s, hipY - 0.18 * s);
    c.moveTo(0.22 * s, shoulderY + 0.02 * s);
    c.lineTo(0.26 * s, hipY - 0.18 * s);
    c.stroke();

    // 5. Secondary-motion Backpack OR Jetpack with twin flames
    const packLag = isRunning ? Math.sin(phase * 2 - 0.5) * 0.03 * s : 0;
    const packX = clamp(-player.vx * 0.008 * s, -0.05 * s, 0.05 * s);
    const packY = shoulderY + 0.09 * s + packLag;

    if (isJet) {
      c.fillStyle = "#495057";
      c.strokeStyle = "#0e1d30";
      c.lineWidth = lw;
      c.beginPath();
      c.roundRect(-0.29 * s + packX, packY, 0.58 * s, 0.56 * s, 0.1 * s);
      c.fill();
      c.stroke();
      // Metallic canister cylinders
      c.fillStyle = "#868e96";
      c.fillRect(-0.22 * s + packX, packY + 0.06 * s, 0.16 * s, 0.44 * s);
      c.fillRect(0.06 * s + packX, packY + 0.06 * s, 0.16 * s, 0.44 * s);
      // Twin blazing flames
      for (const side of [-0.14, 0.14]) {
        const fl = (0.58 + Math.random() * 0.34) * s;
        const fx = side * s + packX;
        const fy = packY + 0.55 * s;
        const fg = c.createLinearGradient(fx, fy, fx, fy + fl);
        fg.addColorStop(0, "#fff9db");
        fg.addColorStop(0.35, "#ffd43b");
        fg.addColorStop(1, "rgba(255, 77, 79, 0)");
        c.fillStyle = fg;
        c.beginPath();
        c.moveTo(fx - 0.1 * s, fy);
        c.lineTo(fx + 0.1 * s, fy);
        c.lineTo(fx, fy + fl);
        c.closePath();
        c.fill();
      }
    } else {
      c.save();
      c.translate(packX, packY + 0.24 * s);
      c.rotate(shoulderTilt * 0.7);
      // Main pack
      c.fillStyle = ch.pack;
      c.strokeStyle = "#0e1d30";
      c.lineWidth = lw;
      c.beginPath();
      c.roundRect(-0.23 * s, -0.22 * s, 0.46 * s, 0.46 * s, 0.1 * s);
      c.fill();
      c.stroke();
      // Darker bottom pocket
      c.fillStyle = ch.packPocket;
      c.beginPath();
      c.roundRect(-0.19 * s, 0.02 * s, 0.38 * s, 0.18 * s, 0.06 * s);
      c.fill();
      c.stroke();
      // Crisp zipper stripe
      c.fillStyle = ch.zip;
      c.fillRect(-0.13 * s, -0.04 * s, 0.26 * s, 0.05 * s);
      c.restore();
    }

    // 6. Mid/foreground swinging arms (elbow + forearm clearly visible pumping back!)
    if (armsSorted[0].depth >= -0.15) drawArm(armsSorted[0], false);
    drawArm(armsSorted[1], true);

    // 7. Neck, ears, hair & backwards cap
    const headBob = isRunning ? Math.sin(phase * 2 - 0.3) * 0.02 * s : 0;
    const headX = clamp(player.vx * 0.012 * s, -0.07 * s, 0.07 * s);
    const headY = shoulderY - 0.27 * s + headBob;

    // Neck
    c.fillStyle = ch.skinShade;
    c.fillRect(headX - 0.09 * s, shoulderY - 0.12 * s, 0.18 * s, 0.16 * s);

    // Ears peeking out either side
    c.fillStyle = ch.skinShade;
    c.strokeStyle = "#0e1d30";
    c.lineWidth = lw * 0.8;
    c.beginPath();
    c.arc(headX - 0.25 * s, headY + 0.02 * s, 0.065 * s, 0, Math.PI * 2);
    c.arc(headX + 0.25 * s, headY + 0.02 * s, 0.065 * s, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Head sphere
    c.fillStyle = ch.skin;
    c.beginPath();
    c.arc(headX, headY, 0.25 * s, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Hair back peeking below cap
    c.fillStyle = ch.hair;
    c.beginPath();
    c.arc(headX, headY - 0.02 * s, 0.255 * s, 0.12, Math.PI - 0.12, false);
    c.fill();

    // Cap dome
    c.fillStyle = ch.cap;
    c.strokeStyle = "#0e1d30";
    c.lineWidth = lw;
    c.beginPath();
    c.arc(headX, headY - 0.05 * s, 0.265 * s, Math.PI, 0, false);
    c.closePath();
    c.fill();
    c.stroke();

    // Subtle sunlit cap panel highlight
    c.fillStyle = "rgba(255, 255, 255, 0.24)";
    c.beginPath();
    c.ellipse(headX - 0.06 * s, headY - 0.17 * s, 0.1 * s, 0.055 * s, -0.35, 0, Math.PI * 2);
    c.fill();

    // Backwards cap bill facing camera
    c.fillStyle = ch.capBill;
    c.beginPath();
    c.roundRect(headX - 0.2 * s, headY - 0.06 * s, 0.4 * s, 0.11 * s, 0.05 * s);
    c.fill();
    c.stroke();

    // Animated swinging ponytail for Mia & Nova!
    if (ch.hairStyle === "ponytail") {
      const sway = Math.sin(phase + 0.5) * 0.08 * s - clamp(player.vx * 0.012 * s, -0.09 * s, 0.09 * s);
      c.fillStyle = ch.hair;
      c.strokeStyle = "#0e1d30";
      c.lineWidth = lw * 0.85;
      c.beginPath();
      c.moveTo(headX - 0.07 * s, headY - 0.01 * s);
      c.quadraticCurveTo(headX + sway, headY + 0.24 * s, headX + sway * 1.45, headY + 0.36 * s);
      c.quadraticCurveTo(headX + 0.1 * s + sway * 0.4, headY + 0.16 * s, headX + 0.07 * s, headY - 0.01 * s);
      c.closePath();
      c.fill();
      c.stroke();
      // Hair tie ring
      c.fillStyle = ch.cap;
      c.beginPath();
      c.arc(headX, headY + 0.01 * s, 0.065 * s, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // Subtle motion speed mark around feet during fast menu jog
    if (isMenu && Math.sin(phase * 2) > 0.4) {
      c.strokeStyle = "rgba(255,255,255,0.45)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-0.32 * s, -0.04 * s);
      c.lineTo(-0.5 * s, 0.08 * s);
      c.moveTo(0.32 * s, -0.04 * s);
      c.lineTo(0.5 * s, 0.08 * s);
      c.stroke();
    }

    c.restore();
  }

  drawGuard(guard, player, time, mode) {
    if (mode === "menu") return;
    // Slight lateral offset keeps the runner clearly visible even during rolls
    const gx = guard.x + (player.targetLane > 0 ? -0.78 : 0.78);
    const p = this.project(gx, 0, -guard.dist);
    if (!p) return;
    const s = p.s * 0.9;
    const c = this.ctx;
    const phase = time * 13.5 + 0.6;
    const bob = Math.abs(Math.sin(phase)) * 0.11 * s;
    const lw = Math.max(1.1, 0.028 * s);
    const hipY = -0.82 * s - bob;
    const shY = -1.48 * s - bob;

    c.save();
    c.globalAlpha = 0.92;
    c.translate(p.x, p.y);
    c.rotate(clamp((player.x - guard.x) * 0.04, -0.14, 0.14));

    // Articulated pumping legs
    for (const side of [-1, 1]) {
      const lp = phase + (side === -1 ? Math.PI : 0);
      const sw = Math.sin(lp);
      const kick = Math.max(0, Math.sin(lp - 0.35));
      const hx = side * 0.19 * s;
      const kx = hx + side * 0.03 * s;
      const ky = hipY + 0.36 * s - kick * 0.08 * s;
      const ax = kx;
      const ay = Math.min(-0.08 * s, ky + 0.38 * s - kick * 0.24 * s);
      this._capsule(hx, hipY, kx, ky, 0.22 * s, "#132942", "#0b1624", lw);
      this._capsule(kx, ky, ax, ay, 0.19 * s, "#102236", "#0b1624", lw);
      // Heavy black boot
      c.fillStyle = "#181a1f";
      c.strokeStyle = "#0b1624";
      c.beginPath();
      c.ellipse(ax, ay + 0.03 * s, 0.13 * s, (0.09 + 0.05 * kick) * s, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // Pumping arms (one reaching slightly forward toward runner)
    for (const side of [-1, 1]) {
      const ap = phase + (side === 1 ? Math.PI : 0);
      const sw = Math.sin(ap);
      const sx = side * 0.4 * s;
      const ex = sx + side * (0.14 + Math.max(0, sw) * 0.08) * s;
      const ey = shY + 0.32 * s - Math.abs(sw) * 0.08 * s;
      const handY = ey + (sw > 0 ? -0.06 : -0.18) * s;
      this._capsule(sx, shY, ex, ey, 0.17 * s, "#1b3554", "#0b1624", lw);
      this._capsule(ex, ey, ex + side * 0.02 * s, handY, 0.145 * s, "#162d47", "#0b1624", lw);
      c.fillStyle = "#f1bfa0";
      c.beginPath();
      c.arc(ex + side * 0.02 * s, handY, 0.08 * s, 0, Math.PI * 2);
      c.fill();
    }

    // Broad navy coat torso + utility belt
    c.fillStyle = "#1b3554";
    c.strokeStyle = "#0b1624";
    c.lineWidth = lw;
    c.beginPath();
    c.roundRect(-0.4 * s, shY - 0.06 * s, 0.8 * s, 0.78 * s, 0.16 * s);
    c.fill();
    c.stroke();
    // Gold badge stripe + belt
    c.fillStyle = "#ffd43b";
    c.fillRect(-0.28 * s, shY + 0.28 * s, 0.56 * s, 0.08 * s);
    c.fillStyle = "#101820";
    c.fillRect(-0.38 * s, hipY - 0.06 * s, 0.76 * s, 0.1 * s);

    // Head + police cap
    c.fillStyle = "#f1bfa0";
    c.beginPath();
    c.arc(0, shY - 0.27 * s, 0.25 * s, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#142942";
    c.beginPath();
    c.arc(0, shY - 0.34 * s, 0.27 * s, Math.PI, 0, false);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();

    // Bounding guard dog running beside him with galloping legs & wagging tail
    const dogSide = player.targetLane > 0 ? -0.72 : 0.72;
    const dp = this.project(gx + dogSide, 0, -guard.dist + 0.15);
    if (dp) {
      const ds = dp.s;
      const dph = time * 19;
      const dbob = Math.abs(Math.sin(dph)) * 0.12 * ds;
      c.save();
      c.translate(dp.x, dp.y);
      // Animated legs
      for (const side of [-1, 1]) {
        const lx = side * 0.13 * ds;
        const lsw = Math.sin(dph + (side === -1 ? 0 : Math.PI)) * 0.11 * ds;
        this._capsule(lx, -0.26 * ds - dbob, lx + lsw * 0.3, -0.05 * ds - Math.max(0, lsw), 0.09 * ds, "#70421b", "#2b1708", lw * 0.75);
      }
      // Body
      c.fillStyle = "#8d5524";
      c.strokeStyle = "#2b1708";
      c.lineWidth = Math.max(1, 0.03 * ds);
      c.beginPath();
      c.roundRect(-0.22 * ds, -0.52 * ds - dbob, 0.44 * ds, 0.34 * ds, 0.12 * ds);
      c.fill();
      c.stroke();
      // Wagging tail
      const wag = Math.sin(time * 28) * 0.14 * ds;
      this._capsule(0, -0.44 * ds - dbob, wag, -0.68 * ds - dbob, 0.065 * ds, "#70421b", "#2b1708", lw * 0.6);
      // Head + floppy ears
      c.beginPath();
      c.arc(0, -0.64 * ds - dbob, 0.16 * ds, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#5c3413";
      c.beginPath();
      c.ellipse(-0.15 * ds, -0.63 * ds - dbob, 0.06 * ds, 0.11 * ds, 0.35, 0, Math.PI * 2);
      c.ellipse(0.15 * ds, -0.63 * ds - dbob, 0.06 * ds, 0.11 * ds, -0.35, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  drawParticles(particles) {
    const c = this.ctx;
    for (const pt of particles) {
      const p = this.project(pt.x, pt.y, pt.z);
      if (!p) continue;
      const r = Math.max(1.5, pt.size * p.s * (pt.life / pt.maxLife));
      c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(p.x, p.y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  drawPopups(popups) {
    const c = this.ctx;
    c.save();
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const pop of popups) {
      const p = this.project(pop.x, pop.y, pop.z);
      if (!p) continue;
      const alpha = clamp(pop.life / pop.maxLife, 0, 1);
      c.globalAlpha = alpha;
      c.font = `900 ${Math.round(clamp(pop.scale * 22, 16, 30))}px "Impact", "Arial Black", system-ui, sans-serif`;
      c.strokeStyle = "#122033";
      c.lineWidth = 4;
      c.strokeText(pop.text, p.x, p.y);
      c.fillStyle = pop.color;
      c.fillText(pop.text, p.x, p.y);
    }
    c.restore();
  }

  drawSpeedLines(time, intensity) {
    const c = this.ctx;
    const cx = this.width * 0.5;
    const cy = this.horizonY + 20;
    c.save();
    c.strokeStyle = `rgba(255, 255, 255, ${0.28 * intensity})`;
    c.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + Math.sin(time * 3 + i) * 0.08;
      const inner = 190 + ((time * 420 + i * 73) % 140);
      const outer = inner + 70 + 60 * intensity;
      c.beginPath();
      c.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner * 0.6);
      c.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer * 0.6);
      c.stroke();
    }
    c.restore();
  }
}
