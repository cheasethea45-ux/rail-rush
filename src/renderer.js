// Sunlit cel-shaded 3D perspective projection renderer on Canvas 2D
import { getCharById, getBoardById } from "./catalog.js?v=5";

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

// Dynamic Cambodian temple & jungle zones cycling smoothly every 120m
export const WORLD_ZONE_LEN = 120;
export const WORLD_THEMES = [
  {
    name: "ANGKOR WAT",
    templeStyle: "angkor",
    sky: ["#1f7a8c", "#4ea8c8", "#f7c873", "#ffe8b6"],
    fog: [232, 212, 168],
    sunColor: "#fff8db",
    sunGlow: "#ffba42",
    sunY: 0.56,
    cloud: "#fff2d6",
    bldg: "#4b382a",
    bldgDark: "#38291e",
    win: "#ffd479",
    groundTop: "#5ea69e",
    groundMid: "#2b6b59",
    groundBot: "#1c4a38",
    bedA: "#b59b78",
    bedB: "#a18764",
    stoneSeam: "#5c533c",
    curbA: "#9b8c71",
    curbB: "#82745a",
    riverA: "#2a9d8f",
    riverB: "#1f7a70",
    ripple: "rgba(255, 244, 214, 0.36)",
    bankA: "#3d7a47",
    bankB: "#2f6338",
    foliage: "#2d6a4f",
    foliageHi: "#52b788",
    stars: 0,
    isNight: 0,
    lampGlow: 0.25,
    sunRays: 0.3,
  },
  {
    name: "TA PROHM",
    templeStyle: "taprohm",
    sky: ["#1b4332", "#2d6a4f", "#74c69d", "#d8f3dc"],
    fog: [152, 206, 178],
    sunColor: "#f1ffe7",
    sunGlow: "#b7e4c7",
    sunY: 0.46,
    cloud: "#d8f3dc",
    bldg: "#364034",
    bldgDark: "#263024",
    win: "#95d5b2",
    groundTop: "#40916c",
    groundMid: "#24573e",
    groundBot: "#143625",
    bedA: "#8d8a72",
    bedB: "#78755f",
    stoneSeam: "#385936",
    curbA: "#7c8566",
    curbB: "#646e50",
    riverA: "#1e7a6d",
    riverB: "#155e54",
    ripple: "rgba(216, 243, 220, 0.32)",
    bankA: "#246635",
    bankB: "#1b4f28",
    foliage: "#1b4332",
    foliageHi: "#40916c",
    stars: 0,
    isNight: 0,
    lampGlow: 0.4,
    sunRays: 0.55,
  },
  {
    name: "RIVER SUNSET",
    templeStyle: "angkor",
    sky: ["#3c1d4c", "#8f3459", "#e76f51", "#ffd194"],
    fog: [232, 152, 114],
    sunColor: "#fff3bf",
    sunGlow: "#ff922b",
    sunY: 0.7,
    cloud: "#ffcab0",
    bldg: "#42273b",
    bldgDark: "#2f1b2b",
    win: "#ffcb6b",
    groundTop: "#c26d6a",
    groundMid: "#5c4352",
    groundBot: "#2b202e",
    bedA: "#9e7c66",
    bedB: "#876754",
    stoneSeam: "#4d3836",
    curbA: "#8f6d5a",
    curbB: "#785a49",
    riverA: "#b55d6e",
    riverB: "#7a3e54",
    ripple: "rgba(255, 220, 150, 0.45)",
    bankA: "#3d5238",
    bankB: "#2d3d29",
    foliage: "#283828",
    foliageHi: "#4e6b42",
    stars: 0.32,
    isNight: 0.3,
    lampGlow: 0.72,
    sunRays: 0.2,
  },
  {
    name: "ANGKOR NIGHT",
    templeStyle: "taprohm",
    sky: ["#091326", "#13294b", "#1d405e", "#2b586e"],
    fog: [32, 58, 82],
    sunColor: "#f8f9fa",
    sunGlow: "#74c0fc",
    sunY: 0.35,
    cloud: "#2d4a66",
    bldg: "#101b2e",
    bldgDark: "#0b1220",
    win: "#ffbe55",
    groundTop: "#1f4259",
    groundMid: "#132a38",
    groundBot: "#0c1c24",
    bedA: "#585f63",
    bedB: "#484e52",
    stoneSeam: "#243033",
    curbA: "#4b5559",
    curbB: "#3d464a",
    riverA: "#16425b",
    riverB: "#0f2e40",
    ripple: "rgba(180, 228, 255, 0.28)",
    bankA: "#1b3a30",
    bankB: "#132b23",
    foliage: "#0f2922",
    foliageHi: "#235442",
    stars: 1.0,
    isNight: 1.0,
    lampGlow: 1.0,
    sunRays: 0,
  },
];

function blendThemes(a, b, t) {
  return {
    name: t < 0.5 ? a.name : b.name,
    templeStyle: t < 0.5 ? a.templeStyle : b.templeStyle,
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
    stoneSeam: lerpHex(a.stoneSeam, b.stoneSeam, t),
    curbA: lerpHex(a.curbA, b.curbA, t),
    curbB: lerpHex(a.curbB, b.curbB, t),
    riverA: lerpHex(a.riverA, b.riverA, t),
    riverB: lerpHex(a.riverB, b.riverB, t),
    ripple: t < 0.5 ? a.ripple : b.ripple,
    bankA: lerpHex(a.bankA, b.bankA, t),
    bankB: lerpHex(a.bankB, b.bankB, t),
    foliage: lerpHex(a.foliage, b.foliage, t),
    foliageHi: lerpHex(a.foliageHi, b.foliageHi, t),
    stars: a.stars + (b.stars - a.stars) * t,
    isNight: a.isNight + (b.isNight - a.isNight) * t,
    lampGlow: a.lampGlow + (b.lampGlow - a.lampGlow) * t,
    sunRays: a.sunRays + (b.sunRays - a.sunRays) * t,
  };
}

function getWorldTheme(distance) {
  const n = WORLD_THEMES.length;
  const pos = (Math.max(0, distance) / WORLD_ZONE_LEN) % n;
  const i = Math.floor(pos);
  const frac = pos - i;
  const t = frac > 0.75 ? (frac - 0.75) / 0.25 : 0;
  return blendThemes(WORLD_THEMES[i], WORLD_THEMES[(i + 1) % n], t);
}

// Earthy ancient Khmer stone & jungle teakwood obstacle palettes
const TRAIN_THEMES = {
  blue: { body: "#7a8569", side: "#5e694f", roof: "#4f8a4c", stripe: "#c4a962", front: "#8c8266", moss: "#52b788", bark: false },
  red: { body: "#8c5230", side: "#693b20", roof: "#5a9c52", stripe: "#d9a066", front: "#784426", moss: "#74c69d", bark: true },
  teal: { body: "#9c8d6e", side: "#7a6d52", roof: "#468255", stripe: "#e0c27d", front: "#a89878", moss: "#69db7c", bark: false },
  orange: { body: "#6e472b", side: "#52331d", roof: "#785233", stripe: "#b88b58", front: "#5e3b22", moss: "#52b788", bark: true },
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

    // Compute smoothly cycling Cambodian temple & jungle theme
    this.theme = getWorldTheme(state.mode === "menu" ? 0 : distance);
    FOG_RGB = this.theme.fog;

    this.drawSkyAndCity(time, distance);
    this.drawTrackEnvironment(distance, time);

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
        this.drawSingleGantry(item.data.z, time);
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

  _drawKhmerTower(cx, baseY, bw, bh, fill, accent) {
    const c = this.ctx;
    c.fillStyle = fill;
    // Stepped lotus-bud Khmer prang silhouette
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const f0 = i / tiers;
      const f1 = (i + 1) / tiers;
      const tw = bw * (1 - f0 * 0.56);
      const th = bh / tiers;
      const ty = baseY - f1 * bh;
      c.beginPath();
      c.roundRect(cx - tw * 0.5, ty, tw, th + 2, [tw * 0.24, tw * 0.24, 1, 1]);
      c.fill();
      if (accent && i < 3) {
        c.fillStyle = accent;
        c.fillRect(cx - tw * 0.48, ty + th - 2, tw * 0.96, 1.8);
        c.fillStyle = fill;
      }
    }
    // Lotus spire finial
    c.beginPath();
    c.moveTo(cx - bw * 0.12, baseY - bh + 2);
    c.lineTo(cx, baseY - bh - bh * 0.22);
    c.lineTo(cx + bw * 0.12, baseY - bh + 2);
    c.closePath();
    c.fill();
  }

  _drawPalmSilhouette(x, baseY, h, lean, color) {
    const c = this.ctx;
    const tx = x + lean * h;
    const ty = baseY - h;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = Math.max(2.5, h * 0.055);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, baseY);
    c.quadraticCurveTo(x + lean * h * 0.35, baseY - h * 0.55, tx, ty);
    c.stroke();
    // Tropical fronds fanning out
    const angles = [-2.6, -2.0, -1.25, -0.55, 0.15, 0.72];
    c.lineWidth = Math.max(2, h * 0.032);
    for (const a of angles) {
      const fx = tx + Math.cos(a) * h * 0.42;
      const fy = ty + Math.sin(a) * h * 0.22 + h * 0.14;
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + Math.cos(a) * h * 0.22, ty + Math.sin(a) * h * 0.28, fx, fy);
      c.stroke();
    }
    c.restore();
  }

  drawSkyAndCity(time, distance) {
    const c = this.ctx;
    const w = this.width;
    const hy = this.horizonY + 12;
    const th = this.theme || WORLD_THEMES[0];

    // Dynamic Cambodian temple sky gradient
    const sky = c.createLinearGradient(0, 0, 0, hy + 40);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(0.5, th.sky[1]);
    sky.addColorStop(0.84, th.sky[2]);
    sky.addColorStop(1, th.sky[3]);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, this.height);

    // Twinkling stars at dusk / Angkor Night
    if (th.stars > 0.02) {
      c.save();
      for (let i = 0; i < 42; i++) {
        const sx = (((i * 197 + 43) % 1000) / 1000) * w;
        const sy = (((i * 131 + 17) % 1000) / 1000) * (hy * 0.85);
        const tw = 0.45 + 0.55 * Math.sin(time * (2 + (i % 4)) + i * 1.7);
        c.globalAlpha = th.stars * tw * 0.9;
        c.fillStyle = i % 5 === 0 ? "#a5d8ff" : "#fff9db";
        c.beginPath();
        c.arc(sx, sy, i % 6 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    // Golden rising sun (behind Angkor Wat!) OR crescent moon
    const sunX = w * 0.52;
    const sunY = hy * th.sunY;
    const sunGlow = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, 165);
    const [gr, gg, gb] = parseColorRgb(th.sunGlow);
    sunGlow.addColorStop(0, th.sunColor);
    sunGlow.addColorStop(0.3, `rgba(${gr},${gg},${gb},0.58)`);
    sunGlow.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
    c.fillStyle = sunGlow;
    c.beginPath();
    c.arc(sunX, sunY, 165, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = th.sunColor;
    c.beginPath();
    c.arc(sunX, sunY, 29, 0, Math.PI * 2);
    c.fill();
    if (th.isNight > 0.55) {
      c.fillStyle = th.sky[1];
      c.beginPath();
      c.arc(sunX + 10, sunY - 6, 24, 0, Math.PI * 2);
      c.fill();
    }

    // Soft golden jungle sunbeams streaming through the Ta Prohm canopy
    if (th.sunRays > 0.05) {
      c.save();
      c.globalAlpha = th.sunRays * 0.18;
      c.fillStyle = th.sunColor;
      for (let i = 0; i < 4; i++) {
        const rx = w * (0.12 + i * 0.24) + Math.sin(time * 0.4 + i) * 16;
        c.beginPath();
        c.moveTo(rx, 0);
        c.lineTo(rx + 68, 0);
        c.lineTo(rx - 30, hy + 20);
        c.lineTo(rx - 120, hy + 20);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    // Soft drifting tropical clouds
    c.fillStyle = th.cloud;
    c.globalAlpha = th.isNight > 0.6 ? 0.34 : 0.78;
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 290 - time * (6 + (i % 3) * 2) - this.camX * 6) % (w + 260)) + (w + 260)) % (w + 260) - 130;
      const cy = 42 + (i % 3) * 30;
      const s = 0.75 + (i % 2) * 0.35;
      c.beginPath();
      c.ellipse(cx, cy, 48 * s, 15 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(cx - 24 * s, cy + 5 * s, 28 * s, 12 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(cx + 26 * s, cy + 4 * s, 32 * s, 13 * s, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    const shift = -this.camX * 8;
    const tCenter = w * 0.5 + shift;
    const templeCol = th.bldg;
    const templeDark = th.bldgDark;
    const litLine = th.isNight > 0.45 ? "rgba(255, 190, 85, 0.25)" : "rgba(255, 240, 190, 0.24)";

    // Distant lush jungle mountain ridge
    c.fillStyle = th.foliage;
    c.beginPath();
    c.moveTo(0, hy + 18);
    for (let x = 0; x <= w; x += 48) {
      const mound = Math.sin(x * 0.014 + 1.2) * 14 + Math.cos(x * 0.031) * 9 + 20;
      c.lineTo(x, hy - mound);
    }
    c.lineTo(w, hy + 18);
    c.closePath();
    c.fill();

    // ─── ICONIC ANGKOR WAT & TA PROHM SILHOUETTES ─────────────────────────────
    const tBase = hy + 2;
    const scale = clamp(w / 960, 0.55, 1.35);

    if (th.templeStyle === "angkor") {
      // Iconic Angkor Wat 5-tower lotus silhouette + tiered galleries!
      c.fillStyle = templeDark;
      c.fillRect(tCenter - 195 * scale, tBase - 22 * scale, 390 * scale, 26 * scale);
      c.fillRect(tCenter - 145 * scale, tBase - 38 * scale, 290 * scale, 18 * scale);

      // Subtle glowing colonnade doorway dots
      c.fillStyle = th.win;
      c.globalAlpha = th.isNight > 0.35 ? 0.72 : 0.35;
      for (let i = -8; i <= 8; i++) {
        c.fillRect(tCenter + i * 20 * scale - 2.5 * scale, tBase - 14 * scale, 5 * scale, 9 * scale);
      }
      c.globalAlpha = 1;

      // 5 iconic lotus towers (outer left, inner left, tall center, inner right, outer right)
      this._drawKhmerTower(tCenter - 150 * scale, tBase - 22 * scale, 46 * scale, 62 * scale, templeCol, litLine);
      this._drawKhmerTower(tCenter - 78 * scale, tBase - 36 * scale, 56 * scale, 82 * scale, templeCol, litLine);
      this._drawKhmerTower(tCenter, tBase - 38 * scale, 70 * scale, 114 * scale, templeDark, litLine);
      this._drawKhmerTower(tCenter + 78 * scale, tBase - 36 * scale, 56 * scale, 82 * scale, templeCol, litLine);
      this._drawKhmerTower(tCenter + 150 * scale, tBase - 22 * scale, 46 * scale, 62 * scale, templeCol, litLine);

      // Flanking Cambodian sugar-palm trees framing Angkor Wat
      this._drawPalmSilhouette(tCenter - 265 * scale, tBase + 6, 86 * scale, -0.14, templeDark);
      this._drawPalmSilhouette(tCenter - 225 * scale, tBase + 4, 62 * scale, 0.12, th.foliage);
      this._drawPalmSilhouette(tCenter + 235 * scale, tBase + 4, 78 * scale, -0.1, templeDark);
      this._drawPalmSilhouette(tCenter + 280 * scale, tBase + 6, 68 * scale, 0.15, th.foliage);
    } else {
      // Ta Prohm Temple: crumbling sandstone sanctuary overgrown by giant silk-cotton roots!
      c.fillStyle = templeDark;
      c.fillRect(tCenter - 170 * scale, tBase - 30 * scale, 340 * scale, 34 * scale);
      // Asymmetric ruined towers + moss canopy
      this._drawKhmerTower(tCenter - 115 * scale, tBase - 28 * scale, 54 * scale, 74 * scale, templeCol, litLine);
      this._drawKhmerTower(tCenter + 5 * scale, tBase - 30 * scale, 68 * scale, 96 * scale, templeDark, litLine);
      this._drawKhmerTower(tCenter + 115 * scale, tBase - 26 * scale, 50 * scale, 64 * scale, templeCol, litLine);

      // Massive silk-cotton tree canopy rising behind Ta Prohm
      c.fillStyle = th.foliage;
      for (const [ox, oy, rad] of [[-128, -94, 34], [-96, -108, 30], [18, -112, 38], [58, -96, 30], [130, -82, 34]]) {
        c.beginPath();
        c.arc(tCenter + ox * scale, tBase + oy * scale, rad * scale, 0, Math.PI * 2);
        c.fill();
      }
      // Pale gnarled Ta Prohm roots cascading down over the temple stones!
      c.save();
      c.strokeStyle = th.isNight > 0.5 ? "#5c6d75" : "#a89878";
      c.lineWidth = Math.max(2.5, 5.5 * scale);
      c.lineCap = "round";
      for (const rx of [-120, -102, 12, 28, 108]) {
        c.beginPath();
        c.moveTo(tCenter + rx * scale, tBase - 86 * scale);
        c.bezierCurveTo(
          tCenter + (rx - 14) * scale, tBase - 58 * scale,
          tCenter + (rx + 18) * scale, tBase - 34 * scale,
          tCenter + (rx + (rx > 0 ? 12 : -10)) * scale, tBase + 4
        );
        c.stroke();
      }
      c.restore();

      // Framing jungle palms & canopy puffs
      this._drawPalmSilhouette(tCenter - 255 * scale, tBase + 6, 90 * scale, 0.14, th.foliage);
      this._drawPalmSilhouette(tCenter + 255 * scale, tBase + 6, 84 * scale, -0.14, th.foliage);
    }

    // Distant shimmering moat & jungle ground band below horizon
    const gBand = c.createLinearGradient(0, hy - 2, 0, this.height);
    gBand.addColorStop(0, th.groundTop);
    gBand.addColorStop(0.22, th.groundMid);
    gBand.addColorStop(1, th.groundBot);
    c.fillStyle = gBand;
    c.fillRect(0, hy, w, this.height - hy);

    // Also gently drop a few unused city constants notice — clean forest/temple palette ready!
    c.save();
    c.globalAlpha = th.isNight > 0.5 ? 0.24 : 0.18;
    c.fillStyle = templeDark;
    c.fillRect(tCenter - 150 * scale, hy + 4, 300 * scale, 22);
    c.fillStyle = th.sunGlow;
    for (let i = 0; i < 6; i++) {
      const rx = tCenter + Math.sin(time * 1.4 + i * 1.9) * 32 * scale;
      c.fillRect(rx - (24 - i * 2) * scale, hy + 6 + i * 6, (48 - i * 4) * scale, 2.5);
    }
    c.restore();
  }

  drawTrackEnvironment(distance, time = 0) {
    const zNear = this.camZ + 0.5;
    const th = this.theme || WORLD_THEMES[0];
    const riverOuter = 9.2;
    const bankOuter = 13.5;

    // ─── FLANKING EMERALD RIVERS (left & right of the ancient stone causeway) ─
    this.worldQuad([-riverOuter, -0.18, zNear], [-TRACK_HALF_W, -0.18, zNear], [-TRACK_HALF_W, -0.18, FAR_Z], [-riverOuter, -0.18, FAR_Z], th.riverB);
    this.worldQuad([TRACK_HALF_W, -0.18, zNear], [riverOuter, -0.18, zNear], [riverOuter, -0.18, FAR_Z], [TRACK_HALF_W, -0.18, FAR_Z], th.riverB);

    // Lush mossy jungle banks rising beyond the rivers
    this.worldQuad([-bankOuter, 0.22, zNear], [-riverOuter, -0.05, zNear], [-riverOuter, -0.05, FAR_Z], [-bankOuter, 0.22, FAR_Z], th.bankB);
    this.worldQuad([riverOuter, -0.05, zNear], [bankOuter, 0.22, zNear], [bankOuter, 0.22, FAR_Z], [riverOuter, -0.05, FAR_Z], th.bankB);

    // Base ancient laterite stone causeway (3 wide running lanes)
    this.worldQuad(
      [-TRACK_HALF_W, 0, zNear],
      [TRACK_HALF_W, 0, zNear],
      [TRACK_HALF_W, 0, FAR_Z],
      [-TRACK_HALF_W, 0, FAR_Z],
      th.bedB
    );

    // Scrolling carved stone blocks, shimmering river ripples, lotus pads & jungle trees!
    const segLen = 5;
    const segOffset = distance % (segLen * 2);
    for (let z = -segOffset; z < FAR_Z; z += segLen) {
      const z0 = Math.max(zNear, z);
      const z1 = Math.min(FAR_Z, z + segLen);
      if (z1 <= z0) continue;
      const midZ = (z0 + z1) * 0.5;
      const panelIdx = Math.floor((z + distance + 0.01) / segLen);
      const even = panelIdx % 2 === 0;

      // Alternating weathered sandstone causeway flagstones
      const bedCol = fogColor(even ? th.bedA : th.bedB, midZ);
      this.worldQuad(
        [-TRACK_HALF_W, 0, z0],
        [TRACK_HALF_W, 0, z0],
        [TRACK_HALF_W, 0, z1],
        [-TRACK_HALF_W, 0, z1],
        bedCol
      );

      // Animated shimmering river bands
      const rivCol = fogColor(even ? th.riverA : th.riverB, midZ);
      this.worldQuad([-riverOuter, -0.16, z0], [-TRACK_HALF_W, -0.16, z0], [-TRACK_HALF_W, -0.16, z1], [-riverOuter, -0.16, z1], rivCol);
      this.worldQuad([TRACK_HALF_W, -0.16, z0], [riverOuter, -0.16, z0], [riverOuter, -0.16, z1], [TRACK_HALF_W, -0.16, z1], rivCol);

      // Soft scrolling light ripple streaks on the water
      const ripShift = Math.sin(time * 2.2 + panelIdx * 1.4) * 0.45;
      this.worldQuad([-7.1 + ripShift, -0.13, z0 + 1.1], [-5.4 + ripShift, -0.13, z0 + 1.1], [-5.3 + ripShift, -0.13, z0 + 1.65], [-7.0 + ripShift, -0.13, z0 + 1.65], th.ripple);
      this.worldQuad([5.5 - ripShift, -0.13, z0 + 2.4], [7.2 - ripShift, -0.13, z0 + 2.4], [7.3 - ripShift, -0.13, z0 + 2.95], [5.6 - ripShift, -0.13, z0 + 2.95], th.ripple);

      // Floating green lily pads + pink lotus flowers (and warm glowing lanterns at dusk/night!)
      if (panelIdx % 2 === 0 && midZ < 76) {
        const side = panelIdx % 4 === 0 ? -1 : 1;
        const lx = side * (5.65 + (Math.abs(panelIdx * 17) % 14) * 0.1);
        const lp = this.project(lx, -0.12, midZ);
        if (lp && lp.s > 4) {
          const c = this.ctx;
          c.fillStyle = fogColor("#2b8a3e", midZ);
          c.beginPath();
          c.ellipse(lp.x, lp.y, 0.58 * lp.s, 0.22 * lp.s, 0, 0, Math.PI * 2);
          c.fill();
          // Pink lotus blossom
          c.fillStyle = th.lampGlow > 0.5 ? "#ffe066" : "#ff85a1";
          c.beginPath();
          c.arc(lp.x, lp.y - 0.08 * lp.s, Math.max(2, 0.17 * lp.s), 0, Math.PI * 2);
          c.fill();
          if (th.lampGlow > 0.35) {
            const lg = c.createRadialGradient(lp.x, lp.y - 0.08 * lp.s, 1, lp.x, lp.y - 0.08 * lp.s, Math.max(6, 0.72 * lp.s));
            lg.addColorStop(0, `rgba(255, 210, 100, ${0.65 * th.lampGlow})`);
            lg.addColorStop(1, "rgba(255, 210, 100, 0)");
            c.fillStyle = lg;
            c.beginPath();
            c.arc(lp.x, lp.y - 0.08 * lp.s, Math.max(6, 0.72 * lp.s), 0, Math.PI * 2);
            c.fill();
          }
        }
      }

      // Carved mossy stone Naga bridge balustrade ledges lining both sides of causeway
      const curbTop = fogColor(even ? th.curbA : th.curbB, midZ);
      const curbSide = fogColor(even ? th.curbB : th.stoneSeam, midZ);
      this.worldQuad([-TRACK_HALF_W - 0.45, 0.42, z0], [-TRACK_HALF_W + 0.02, 0.42, z0], [-TRACK_HALF_W + 0.02, 0.42, z1], [-TRACK_HALF_W - 0.45, 0.42, z1], curbTop);
      this.worldQuad([-TRACK_HALF_W + 0.02, 0, z0], [-TRACK_HALF_W + 0.02, 0.42, z0], [-TRACK_HALF_W + 0.02, 0.42, z1], [-TRACK_HALF_W + 0.02, 0, z1], curbSide);
      this.worldQuad([TRACK_HALF_W - 0.02, 0.42, z0], [TRACK_HALF_W + 0.45, 0.42, z0], [TRACK_HALF_W + 0.45, 0.42, z1], [TRACK_HALF_W - 0.02, 0.42, z1], curbTop);
      this.worldQuad([TRACK_HALF_W - 0.02, 0, z0], [TRACK_HALF_W - 0.02, 0.42, z0], [TRACK_HALF_W - 0.02, 0.42, z1], [TRACK_HALF_W - 0.02, 0, z1], curbSide);

      // Alternating lush bank patches
      const bankCol = fogColor(even ? th.bankA : th.bankB, midZ);
      this.worldQuad([-bankOuter, 0.24, z0], [-riverOuter, -0.02, z0], [-riverOuter, -0.02, z1], [-bankOuter, 0.24, z1], bankCol);
      this.worldQuad([riverOuter, -0.02, z0], [bankOuter, 0.24, z0], [bankOuter, 0.24, z1], [riverOuter, -0.02, z1], bankCol);

      // Towering jungle trees & mossy temple ruin pillars lining the outer river banks!
      if (panelIdx % 2 === 0 && midZ > 2 && midZ < 92) {
        for (const side of [-1, 1]) {
          const tx = side * (9.55 + ((Math.abs(panelIdx * 13 + side * 5)) % 4) * 0.45);
          const trunkCol = fogColor(even ? "#5c4028" : "#4a321f", midZ);
          const leafCol = fogColor(even ? th.foliage : th.foliageHi, midZ);
          const leafHi = fogColor(th.foliageHi, midZ);
          const treeH = 4.4 + (Math.abs(panelIdx * 7) % 3) * 1.1;
          const baseP = this.project(tx, 0.15, midZ);
          const topP = this.project(tx, treeH, midZ);
          if (baseP && topP) {
            const c = this.ctx;
            // Curved trunk
            c.strokeStyle = trunkCol;
            c.lineWidth = Math.max(3, 0.46 * baseP.s);
            c.lineCap = "round";
            c.beginPath();
            c.moveTo(baseP.x, baseP.y);
            c.quadraticCurveTo(baseP.x - side * 0.35 * baseP.s, (baseP.y + topP.y) * 0.5, topP.x, topP.y);
            c.stroke();
            // Full lush tropical canopy cluster
            const cr = Math.max(6, 1.55 * topP.s);
            c.fillStyle = leafCol;
            c.beginPath();
            c.arc(topP.x, topP.y, cr, 0, Math.PI * 2);
            c.fill();
            c.beginPath();
            c.arc(topP.x - cr * 0.65, topP.y + cr * 0.18, cr * 0.72, 0, Math.PI * 2);
            c.fill();
            c.beginPath();
            c.arc(topP.x + cr * 0.62, topP.y + cr * 0.2, cr * 0.72, 0, Math.PI * 2);
            c.fill();
            // Sunlit top leaf highlight
            c.fillStyle = leafHi;
            c.beginPath();
            c.arc(topP.x - cr * 0.18, topP.y - cr * 0.26, cr * 0.58, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    }

    // Subtle carved moss-filled stone seams dividing the 3 lanes (replaces steel railroad rails!)
    const seamCol = th.stoneSeam;
    for (const dividerX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
      this.worldQuad(
        [dividerX - 0.11, 0.02, zNear],
        [dividerX + 0.11, 0.02, zNear],
        [dividerX + 0.11, 0.02, FAR_Z],
        [dividerX - 0.11, 0.02, FAR_Z],
        seamCol
      );
      this.worldQuad(
        [dividerX - 0.04, 0.03, zNear],
        [dividerX + 0.04, 0.03, zNear],
        [dividerX + 0.04, 0.03, FAR_Z],
        [dividerX - 0.04, 0.03, FAR_Z],
        "rgba(82, 183, 136, 0.48)"
      );
    }

    // Subtle horizontal stone slab joints scrolling across the 3 lanes
    const jointStep = 2.6;
    const jointOffset = distance % jointStep;
    for (let z = -jointOffset; z < 84; z += jointStep) {
      if (z < zNear) continue;
      const jc = fogColor(th.stoneSeam, z, 36, 92);
      this.worldQuad(
        [-TRACK_HALF_W + 0.08, 0.015, z],
        [TRACK_HALF_W - 0.08, 0.015, z],
        [TRACK_HALF_W - 0.08, 0.015, z + 0.14],
        [-TRACK_HALF_W + 0.08, 0.015, z + 0.14],
        jc
      );
    }
  }

  drawSingleGantry(z, time = 0) {
    // Mossy carved Khmer Temple Archway with hanging jungle vines & warm golden lanterns!
    const th = this.theme || WORLD_THEMES[0];
    const stoneCol = fogColor(th.isNight > 0.5 ? "#3b464d" : "#8f8166", z, 44, FAR_Z);
    const stoneDark = fogColor(th.isNight > 0.5 ? "#263036" : "#6b5f48", z, 44, FAR_Z);
    const mossCol = fogColor(th.foliageHi, z, 40, FAR_Z);
    const pEdge = TRACK_HALF_W + 0.35;

    // Carved stepped sandstone arch pillars
    this.worldQuad([-pEdge - 0.72, 0, z], [-pEdge - 0.02, 0, z], [-pEdge - 0.02, 7.6, z], [-pEdge - 0.72, 7.6, z], stoneCol, stoneDark, 1);
    this.worldQuad([pEdge + 0.02, 0, z], [pEdge + 0.72, 0, z], [pEdge + 0.72, 7.6, z], [pEdge + 0.02, 7.6, z], stoneCol, stoneDark, 1);

    // Tiered Khmer lintel crossbeam & peaked crown
    this.worldQuad([-pEdge - 1.0, 6.95, z], [pEdge + 1.0, 6.95, z], [pEdge + 1.0, 7.75, z], [-pEdge - 1.0, 7.75, z], stoneCol, stoneDark, 1.2);
    this.worldQuad([-pEdge - 0.3, 7.75, z], [pEdge + 0.3, 7.75, z], [pEdge + 0.3, 8.25, z], [-pEdge - 0.3, 8.25, z], stoneDark);
    this.worldQuad([-1.4, 8.25, z], [1.4, 8.25, z], [0.85, 9.05, z], [-0.85, 9.05, z], stoneCol);
    // Lush moss caps on top of lintel
    this.worldQuad([-pEdge - 0.8, 7.72, z - 0.02], [-pEdge + 1.4, 7.72, z - 0.02], [-pEdge + 1.4, 7.92, z - 0.02], [-pEdge - 0.8, 7.92, z - 0.02], mossCol);
    this.worldQuad([pEdge - 1.4, 7.72, z - 0.02], [pEdge + 0.8, 7.72, z - 0.02], [pEdge + 0.8, 7.92, z - 0.02], [pEdge - 1.4, 7.92, z - 0.02], mossCol);

    // Hanging jungle vines gently swaying + glowing golden temple lanterns!
    for (const lane of [-1, 0, 1]) {
      const lx = lane * LANE_WIDTH;
      const top = this.project(lx, 6.95, z);
      const lamp = this.project(lx, 6.18, z);
      if (top && lamp && top.s > 3) {
        const c = this.ctx;
        const sway = Math.sin(time * 2.1 + lane * 1.6 + z * 0.1) * 0.14 * lamp.s;
        c.strokeStyle = mossCol;
        c.lineWidth = Math.max(1.2, 0.07 * lamp.s);
        c.beginPath();
        c.moveTo(top.x - 0.6 * lamp.s, top.y);
        c.quadraticCurveTo(top.x - 0.55 * lamp.s + sway, top.y + 0.7 * lamp.s, top.x - 0.6 * lamp.s + sway * 1.3, top.y + 1.45 * lamp.s);
        c.stroke();

        // Warm hanging lantern glow
        const glowRad = Math.max(6, (0.45 + th.lampGlow * 0.55) * lamp.s);
        const lg = c.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, glowRad);
        lg.addColorStop(0, `rgba(255, 224, 120, ${0.42 + th.lampGlow * 0.45})`);
        lg.addColorStop(1, "rgba(255, 190, 70, 0)");
        c.fillStyle = lg;
        c.beginPath();
        c.arc(lamp.x, lamp.y, glowRad, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#ffe066";
        c.beginPath();
        c.arc(lamp.x, lamp.y, Math.max(2, 0.18 * lamp.s), 0, Math.PI * 2);
        c.fill();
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
    // Forest & River obstacle: Mossy Ancient Temple Block OR Giant Teakwood Log / Moving River Raft!
    const theme = TRAIN_THEMES[ob.theme] || TRAIN_THEMES.blue;
    const cx = ob.lane * LANE_WIDTH;
    const xL = cx - TRAIN_HALF_W;
    const xR = cx + TRAIN_HALF_W;
    const z0 = Math.max(this.camZ + 0.5, ob.zStart);
    const z1 = Math.min(FAR_Z, ob.zEnd);
    if (z1 <= z0) return;

    const midZ = (z0 + z1) * 0.5;
    const bodyCol = fogColor(theme.body, midZ);
    const sideCol = fogColor(theme.side, midZ);
    const topCol = fogColor(theme.roof, midZ);
    const bandCol = fogColor(theme.stripe, midZ);
    const frontCol = fogColor(theme.front, z0);
    const mossCol = fogColor(theme.moss, midZ);
    const darkTrim = fogColor("#2b261c", midZ);

    // Contact shadow / dark water trough
    this.worldQuad([xL + 0.08, 0.02, z0], [xR - 0.08, 0.02, z0], [xR - 0.08, 0.02, z1], [xL + 0.08, 0.02, z1], "rgba(10,20,16,0.52)");

    // Visible inner side face (carved stone courses OR rough bark stripes!)
    const drawSide = (sx, outward) => {
      this.worldQuad([sx, 0.05, z0], [sx, TRAIN_HEIGHT - 0.14, z0], [sx, TRAIN_HEIGHT - 0.14, z1], [sx, 0.05, z1], sideCol, darkTrim, 1);
      // Carved golden frieze or bark groove band
      this.worldQuad([sx + outward * 0.01, 1.05, z0], [sx + outward * 0.01, 1.38, z0], [sx + outward * 0.01, 1.38, z1], [sx + outward * 0.01, 1.05, z1], bandCol);
      // Alternating stone masonry joints / bark lines & moss patches
      for (let wz = ob.zStart + 1.6; wz < ob.zEnd - 1.2; wz += 2.8) {
        if (wz < z0 || wz + 1.5 > z1) continue;
        if (theme.bark) {
          this.worldQuad([sx + outward * 0.02, 1.65, wz], [sx + outward * 0.02, 2.02, wz], [sx + outward * 0.02, 2.02, wz + 1.9], [sx + outward * 0.02, 1.65, wz + 1.9], darkTrim);
        } else {
          this.worldQuad([sx + outward * 0.02, 1.56, wz], [sx + outward * 0.02, 2.38, wz], [sx + outward * 0.02, 2.38, wz + 1.6], [sx + outward * 0.02, 1.56, wz + 1.6], bodyCol, darkTrim, 0.9);
          // Trailing vine tuft hanging off temple roof
          this.worldQuad([sx + outward * 0.025, 2.25, wz + 0.3], [sx + outward * 0.025, TRAIN_HEIGHT - 0.12, wz + 0.3], [sx + outward * 0.025, TRAIN_HEIGHT - 0.12, wz + 1.1], [sx + outward * 0.025, 2.25, wz + 1.1], mossCol);
        }
      }
    };

    if (this.camX < xL) drawSide(xL, -1);
    else if (this.camX > xR) drawSide(xR, 1);

    // Mossy runnable top surface (stone terrace OR flattened river log deck!)
    this.worldQuad([xL, TRAIN_HEIGHT, z0], [xR, TRAIN_HEIGHT, z0], [xR, TRAIN_HEIGHT, z1], [xL, TRAIN_HEIGHT, z1], topCol, mossCol, 1);
    this.worldQuad([xL + 0.25, TRAIN_HEIGHT + 0.015, z0 + 0.3], [xR - 0.25, TRAIN_HEIGHT + 0.015, z0 + 0.3], [xR - 0.25, TRAIN_HEIGHT + 0.015, z1 - 0.3], [xL + 0.25, TRAIN_HEIGHT + 0.015, z1 - 0.3], fogColor(theme.stripe, midZ));

    // Stepping stones / moss cushions on roof
    for (let az = ob.zStart + 2.4; az < ob.zEnd - 2.0; az += 5.0) {
      if (az < z0 || az + 1.3 > z1) continue;
      this.worldQuad([cx - 0.55, TRAIN_HEIGHT + 0.07, az], [cx + 0.55, TRAIN_HEIGHT + 0.07, az], [cx + 0.55, TRAIN_HEIGHT + 0.07, az + 1.3], [cx - 0.55, TRAIN_HEIGHT + 0.07, az + 1.3], mossCol);
    }

    // Front face facing camera (carved stone lintel / wooden log rings / glowing torches on moving rafts!)
    if (ob.zStart >= this.camZ + 0.5) {
      this.worldQuad([xL, 0.08, z0], [xR, 0.08, z0], [xR, TRAIN_HEIGHT, z0], [xL, TRAIN_HEIGHT, z0], frontCol, darkTrim, 1.3);
      // Moss drape across top edge
      this.worldQuad([xL - 0.02, TRAIN_HEIGHT - 0.36, z0 - 0.01], [xR + 0.02, TRAIN_HEIGHT - 0.36, z0 - 0.01], [xR + 0.02, TRAIN_HEIGHT + 0.02, z0 - 0.01], [xL - 0.02, TRAIN_HEIGHT + 0.02, z0 - 0.01], mossCol);
      // Carved golden emblem band
      this.worldQuad([xL + 0.12, 1.05, z0 - 0.01], [xR - 0.12, 1.05, z0 - 0.01], [xR - 0.12, 1.38, z0 - 0.01], [xL + 0.12, 1.38, z0 - 0.01], bandCol);

      if (theme.bark) {
        // Concentric wood-ring face on giant fallen teakwood logs!
        const fp = this.project(cx, 1.65, z0 - 0.02);
        if (fp && fp.s > 8) {
          const c = this.ctx;
          c.strokeStyle = bandCol;
          c.lineWidth = Math.max(1.2, 0.06 * fp.s);
          c.beginPath();
          c.arc(fp.x, fp.y, 0.72 * fp.s, 0, Math.PI * 2);
          c.stroke();
          c.beginPath();
          c.arc(fp.x, fp.y, 0.42 * fp.s, 0, Math.PI * 2);
          c.stroke();
        }
      } else {
        // Carved Angkor sandstone arch doorway motif
        this.worldQuad([cx - 0.56, 1.5, z0 - 0.01], [cx + 0.56, 1.5, z0 - 0.01], [cx + 0.56, 2.48, z0 - 0.01], [cx - 0.56, 2.48, z0 - 0.01], darkTrim, bandCol, 1.2);
        this.worldQuad([cx - 0.34, 1.62, z0 - 0.02], [cx + 0.34, 1.62, z0 - 0.02], [cx + 0.34, 2.34, z0 - 0.02], [cx - 0.34, 2.34, z0 - 0.02], fogColor("#382f22", z0));
      }

      // Moving oncoming River Raft / Stone Chariot gets blazing flame lanterns + river foam wake!
      const isMoving = ob.moving;
      const pulse = isMoving ? 0.78 + 0.22 * Math.sin(time * 22) : 0.85;
      for (const lx of [xL + 0.34, xR - 0.34]) {
        const hp = this.project(lx, 0.76, z0 - 0.02);
        if (!hp) continue;
        if (isMoving) {
          const glow = this.ctx.createRadialGradient(hp.x, hp.y, 1, hp.x, hp.y, Math.max(8, 0.85 * hp.s));
          glow.addColorStop(0, `rgba(255, 224, 110, ${0.95 * pulse})`);
          glow.addColorStop(0.45, `rgba(255, 130, 40, ${0.42 * pulse})`);
          glow.addColorStop(1, "rgba(255, 130, 40, 0)");
          this.ctx.fillStyle = glow;
          this.ctx.beginPath();
          this.ctx.arc(hp.x, hp.y, Math.max(8, 0.85 * hp.s), 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.fillStyle = isMoving ? "#fff3bf" : "#fcc419";
        this.ctx.strokeStyle = "#3b2208";
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(hp.x, hp.y, Math.max(2, 0.19 * hp.s), 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
      }
      // Churning river wave-foam warning ahead of oncoming moving rafts/boulders!
      if (isMoving && ob.zStart < 72 && ob.zStart > 4) {
        const blink = Math.sin(time * 20) > 0;
        const chevCol = blink ? "rgba(116, 235, 213, 0.72)" : "rgba(255, 196, 80, 0.56)";
        this.worldQuad([xL + 0.18, 0.06, z0 - 2.4], [xR - 0.18, 0.06, z0 - 2.4], [xR - 0.18, 0.06, z0 - 0.35], [xL + 0.18, 0.06, z0 - 0.35], chevCol);
      }
    }
  }

  drawRamp(ob) {
    // Mossy Ancient Stone / Log Climbable Ramp
    const cx = ob.lane * LANE_WIDTH;
    const xL = cx - TRAIN_HALF_W;
    const xR = cx + TRAIN_HALF_W;
    const z0 = Math.max(this.camZ + 0.4, ob.zStart);
    const z1 = ob.zEnd;
    if (z1 <= z0) return;
    const t0 = (z0 - ob.zStart) / (ob.zEnd - ob.zStart);
    const y0 = t0 * TRAIN_HEIGHT;

    const baseCol = fogColor("#9c8462", (z0 + z1) * 0.5);
    const sideCol = fogColor("#5c4f38", (z0 + z1) * 0.5);
    this.worldQuad([xL, y0, z0], [xR, y0, z0], [xR, TRAIN_HEIGHT, z1], [xL, TRAIN_HEIGHT, z1], baseCol, "#3d311f", 1.2);
    if (this.camX < xL) {
      this.worldQuad([xL, 0, z0], [xL, y0, z0], [xL, TRAIN_HEIGHT, z1], [xL, 0, z1], sideCol);
    } else if (this.camX > xR) {
      this.worldQuad([xR, 0, z0], [xR, y0, z0], [xR, TRAIN_HEIGHT, z1], [xR, 0, z1], sideCol);
    }
    // Golden carved step chevrons guiding runner upward
    for (let i = 0; i < 4; i++) {
      const f0 = i / 4 + 0.05;
      const f1 = f0 + 0.1;
      const sz0 = ob.zStart + (ob.zEnd - ob.zStart) * f0;
      const sz1 = ob.zStart + (ob.zEnd - ob.zStart) * f1;
      if (sz1 < z0) continue;
      const sy0 = f0 * TRAIN_HEIGHT + 0.02;
      const sy1 = f1 * TRAIN_HEIGHT + 0.02;
      this.worldQuad([xL + 0.16, sy0, sz0], [xR - 0.16, sy0, sz0], [xR - 0.16, sy1, sz1], [xL + 0.16, sy1, sz1], fogColor("#ffe066", sz0));
    }
  }

  drawLowBarrier(ob) {
    // Mossy Fallen Jungle Log resting on carved stone blocks (JUMP OVER!)
    const cx = ob.lane * LANE_WIDTH;
    const z = ob.zStart;
    if (z < this.camZ + 0.5) return;
    const xL = cx - 1.05;
    const xR = cx + 1.05;
    const stoneCol = fogColor("#78715a", z);
    const barkCol = fogColor("#6e4226", z);
    const mossCol = fogColor("#52b788", z);
    const vineGold = fogColor("#ffd43b", z);

    // Mossy rock pedestals holding the fallen log
    this.worldQuad([xL + 0.06, 0, z], [xL + 0.34, 0, z], [xL + 0.34, 0.85, z], [xL + 0.06, 0.85, z], stoneCol, "#2c281c", 1);
    this.worldQuad([xR - 0.34, 0, z], [xR - 0.06, 0, z], [xR - 0.06, 0.85, z], [xR - 0.34, 0.85, z], stoneCol, "#2c281c", 1);
    // Thick fallen teakwood log across lane
    this.worldQuad([xL, 0.42, z], [xR, 0.42, z], [xR, 1.12, z], [xL, 1.12, z], barkCol, "#2e1a0c", 1.2);
    // Lush green moss cap along top edge + glowing golden warning vine wraps
    this.worldQuad([xL + 0.05, 0.96, z - 0.01], [xR - 0.05, 0.96, z - 0.01], [xR - 0.05, 1.18, z + 0.14], [xL + 0.05, 1.18, z + 0.14], mossCol);
    for (const vx of [cx - 0.52, cx + 0.32]) {
      this.worldQuad([vx, 0.43, z - 0.015], [vx + 0.2, 0.43, z - 0.015], [vx + 0.32, 1.12, z - 0.015], [vx + 0.12, 1.12, z - 0.015], vineGold);
    }
  }

  drawHighBarrier(ob) {
    // Ta Prohm Stone Gate with Low-Hanging Twisted Branch & Draped Vines (ROLL UNDER!)
    const cx = ob.lane * LANE_WIDTH;
    const z = ob.zStart;
    if (z < this.camZ + 0.5) return;
    const xL = cx - 1.08;
    const xR = cx + 1.08;
    const stoneCol = fogColor("#857a62", z);
    const branchCol = fogColor("#5e3a1f", z);
    const mossCol = fogColor("#40916c", z);
    const leafHi = fogColor("#74c69d", z);

    // Ancient stone gate posts
    this.worldQuad([xL, 0, z], [xL + 0.24, 0, z], [xL + 0.24, 2.8, z], [xL, 2.8, z], stoneCol, "#2c281c", 1);
    this.worldQuad([xR - 0.24, 0, z], [xR, 0, z], [xR, 2.8, z], [xR - 0.24, 2.8, z], stoneCol, "#2c281c", 1);
    // Thick mossy overhanging branch (clear gap underneath y < 1.26 to roll through!)
    this.worldQuad([xL - 0.08, 1.26, z], [xR + 0.08, 1.26, z], [xR + 0.08, 2.38, z], [xL - 0.08, 2.38, z], branchCol, "#29180a", 1.2);
    // Lush green leaf cluster atop branch
    this.worldQuad([xL - 0.1, 2.1, z - 0.01], [xR + 0.1, 2.1, z - 0.01], [xR + 0.1, 2.52, z - 0.01], [xL - 0.1, 2.52, z - 0.01], mossCol);
    this.worldQuad([xL + 0.15, 2.22, z - 0.02], [xR - 0.15, 2.22, z - 0.02], [xR - 0.15, 2.45, z - 0.02], [xL + 0.15, 2.45, z - 0.02], leafHi);

    // Clear golden down-arrow hint on branch so players immediately know to ROLL UNDER
    const pMid = this.project(cx, 1.72, z - 0.03);
    if (pMid && pMid.s > 16) {
      const c = this.ctx;
      const r = 0.23 * pMid.s;
      c.fillStyle = "#ffe066";
      c.strokeStyle = "#2b1c0e";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(pMid.x - r, pMid.y - r * 0.45);
      c.lineTo(pMid.x + r, pMid.y - r * 0.45);
      c.lineTo(pMid.x, pMid.y + r * 0.72);
      c.closePath();
      c.fill();
      c.stroke();
    }
  }

  drawTallBarrier(ob) {
    // Ruined Angkor Pillar Wrapped in Giant Ta Prohm Banyan Roots (dodge left/right!)
    const cx = ob.lane * LANE_WIDTH;
    const z = ob.zStart;
    if (z < this.camZ + 0.5) return;
    const xL = cx - 1.02;
    const xR = cx + 1.02;
    const stoneCol = fogColor("#8a7e66", z);
    const rootCol = fogColor("#c4b18e", z);
    const mossCol = fogColor("#40916c", z);

    this.worldQuad([xL, 0, z], [xR, 0, z], [xR, 2.38, z], [xL, 2.38, z], stoneCol, "#2b2418", 1.3);
    // Lush moss crown
    this.worldQuad([xL - 0.08, 2.1, z - 0.01], [xR + 0.08, 2.1, z - 0.01], [xR + 0.08, 2.48, z - 0.01], [xL - 0.08, 2.48, z - 0.01], mossCol);
    // Pale sweeping Ta Prohm tree roots gripping the stone pillar!
    this.worldQuad([xL + 0.14, 0, z - 0.02], [xL + 0.42, 0, z - 0.02], [cx + 0.18, 2.15, z - 0.02], [cx - 0.16, 2.15, z - 0.02], rootCol, "#4a3d2b", 0.9);
    this.worldQuad([xR - 0.44, 0, z - 0.02], [xR - 0.16, 0, z - 0.02], [cx + 0.04, 1.9, z - 0.02], [cx - 0.22, 1.9, z - 0.02], rootCol, "#4a3d2b", 0.9);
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
