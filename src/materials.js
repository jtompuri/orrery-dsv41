import * as THREE from 'three';
import { TAU } from './mechanism.js';

// ---------------------------------------------------------------------------
// Small procedural canvas helpers.  Every texture in the project is generated
// here, so the page needs no network access and no third-party image assets.
// ---------------------------------------------------------------------------

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rng(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(canvas, { srgb = true, repeat = null, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Wood
// ---------------------------------------------------------------------------

export function createWoodTextures() {
  const rand = rng(0x51a7);

  // Long grain for the top of the base.
  const top = makeCanvas(1024, 1024);
  const t = top.getContext('2d');
  const bg = t.createLinearGradient(0, 0, 1024, 1024);
  bg.addColorStop(0, '#2a1710');
  bg.addColorStop(0.45, '#341c12');
  bg.addColorStop(1, '#1d0f0a');
  t.fillStyle = bg;
  t.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 420; i++) {
    const y = rand() * 1024;
    const amp = 2 + rand() * 12;
    const freq = 0.003 + rand() * 0.009;
    const phase = rand() * TAU;
    t.beginPath();
    for (let x = -10; x <= 1034; x += 8) {
      const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase) * amp * 0.25;
      if (x === -10) t.moveTo(x, yy);
      else t.lineTo(x, yy);
    }
    const light = rand() > 0.5;
    t.strokeStyle = light
      ? `rgba(126, 79, 45, ${0.025 + rand() * 0.10})`
      : `rgba(8, 4, 2, ${0.03 + rand() * 0.12})`;
    t.lineWidth = 0.6 + rand() * 2.2;
    t.stroke();
  }

  for (let k = 0; k < 7; k++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = 8 + rand() * 26;
    t.save();
    t.translate(x, y);
    t.scale(1, 0.35 + rand() * 0.5);
    for (let ring = 0; ring < 5; ring++) {
      t.beginPath();
      t.arc(0, 0, r + ring * 5, 0, TAU);
      t.strokeStyle = `rgba(10, 5, 2, ${0.20 - ring * 0.025})`;
      t.lineWidth = 1.3;
      t.stroke();
    }
    t.restore();
  }

  // A soft polish sheen.
  const sheen = t.createRadialGradient(430, 390, 40, 512, 512, 720);
  sheen.addColorStop(0, 'rgba(255, 215, 160, 0.075)');
  sheen.addColorStop(0.55, 'rgba(255, 205, 150, 0.02)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  t.fillStyle = sheen;
  t.fillRect(0, 0, 1024, 1024);

  // End grain for the cylindrical edge.
  const side = makeCanvas(1024, 512);
  const s = side.getContext('2d');
  const sbg = s.createLinearGradient(0, 0, 0, 512);
  sbg.addColorStop(0, '#24130c');
  sbg.addColorStop(0.5, '#311b11');
  sbg.addColorStop(1, '#1b0e08');
  s.fillStyle = sbg;
  s.fillRect(0, 0, 1024, 512);

  // End-grain arcs sweeping around the log's circumference.
  for (let i = 0; i < 260; i++) {
    const x = rand() * 1024;
    const amp = 20 + rand() * 120;
    const phase = rand() * TAU;
    s.beginPath();
    for (let y = -8; y <= 520; y += 8) {
      const xx = x + Math.sin(y * 0.012 + phase) * amp * 0.18 + Math.sin(y * 0.03 + phase) * 3;
      if (y === -8) s.moveTo(xx, y);
      else s.lineTo(xx, y);
    }
    s.strokeStyle = rand() > 0.5
      ? `rgba(118, 73, 42, ${0.03 + rand() * 0.13})`
      : `rgba(6, 3, 1, ${0.04 + rand() * 0.18})`;
    s.lineWidth = 0.7 + rand() * 2.5;
    s.stroke();
  }
  for (let i = 0; i < 34; i++) {
    const x = rand() * 1024;
    const y = rand() * 512;
    const r = 6 + rand() * 30;
    s.beginPath();
    s.ellipse(x, y, r, r * (0.2 + rand() * 0.4), rand() * TAU, 0, TAU);
    s.strokeStyle = `rgba(8, 4, 2, ${0.08 + rand() * 0.16})`;
    s.lineWidth = 1.2;
    s.stroke();
  }
  s.fillStyle = 'rgba(0,0,0,0.16)';
  s.fillRect(0, 0, 1024, 26);
  s.fillRect(0, 486, 1024, 26);

  return {
    top: canvasTexture(top, { anisotropy: 16 }),
    side: canvasTexture(side, { repeat: [3, 1], anisotropy: 16 }),
  };
}

// ---------------------------------------------------------------------------
// Metals
// ---------------------------------------------------------------------------

export function createBrushedRoughness() {
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, 1024, 1024);
  const rand = rng(0x9b31);
  for (let i = 0; i < 1800; i++) {
    const y = rand() * 1024;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y + (rand() - 0.5) * 3);
    const v = 90 + Math.floor(rand() * 90);
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.06 + rand() * 0.16})`;
    ctx.lineWidth = 0.5 + rand() * 1.6;
    ctx.stroke();
  }
  return canvasTexture(c, { srgb: false, repeat: [2, 2] });
}

export function createTurningRoughness() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9c9c9c';
  ctx.fillRect(0, 0, 512, 512);
  const rand = rng(0x7f13);
  for (let i = 0; i < 800; i++) {
    const y = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.03 + i) * 0.7);
    }
    const v = 100 + Math.floor(rand() * 100);
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.10 + rand() * 0.25})`;
    ctx.lineWidth = 0.6 + rand() * 1.1;
    ctx.stroke();
  }
  return canvasTexture(c, { srgb: false, repeat: [1, 2] });
}

export function createBrassMaterials(shared = {}) {
  const brushed = shared.brushed || createBrushedRoughness();
  const turning = shared.turning || createTurningRoughness();

  const base = {
    metalness: 1,
    side: THREE.DoubleSide,
    envMapIntensity: 1.9,
  };

  return {
    polished: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xc79a52,
      roughness: 0.22,
      clearcoat: 0.25,
      clearcoatRoughness: 0.25,
    }),
    gear: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xcaa35c,
      roughness: 0.3,
      roughnessMap: turning,
      clearcoat: 0.2,
      clearcoatRoughness: 0.3,
    }),
    gearAlt: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xb98c48,
      roughness: 0.34,
      roughnessMap: turning,
    }),
    plate: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xa8803f,
      roughness: 0.36,
      roughnessMap: brushed,
      clearcoat: 0.15,
      clearcoatRoughness: 0.4,
    }),
    rim: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xb58c4a,
      roughness: 0.31,
      roughnessMap: brushed,
      clearcoat: 0.25,
    }),
    dark: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0x7c5a2c,
      roughness: 0.42,
      roughnessMap: brushed,
    }),
    aged: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0x9a7338,
      roughness: 0.4,
      roughnessMap: turning,
    }),
    hub: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xcfa75e,
      roughness: 0.24,
      roughnessMap: turning,
      clearcoat: 0.3,
      clearcoatRoughness: 0.22,
    }),
    steel: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0x9aa1a7,
      roughness: 0.3,
      metalness: 1,
      envMapIntensity: 1.1,
    }),
    darkSteel: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0x565b60,
      roughness: 0.38,
    }),
    trim: new THREE.MeshPhysicalMaterial({
      ...base,
      color: 0xba914d,
      roughness: 0.27,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    }),
  };
}

export function createWoodMaterial(textures) {
  const mat = new THREE.MeshPhysicalMaterial({
    map: textures.top,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.06,
  });
  return mat;
}

export function createWoodSideMaterial(textures) {
  return new THREE.MeshPhysicalMaterial({
    map: textures.side,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.06,
  });
}

// ---------------------------------------------------------------------------
// Planets (all painted/enamelled, procedurally drawn, no photographs)
// ---------------------------------------------------------------------------

function noiseWash(ctx, w, h, rand, colors, count = 260, alpha = 0.08) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 8 + rand() * Math.max(w, h) * 0.14;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = colors[Math.floor(rand() * colors.length)];
    g.addColorStop(0, c.replace('ALPHA', (alpha * (0.5 + rand())).toFixed(3)));
    g.addColorStop(1, c.replace('ALPHA', '0'));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function drawBands(ctx, w, h, rand, stops, count, dark, light) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  for (const [pos, col] of stops) grad.addColorStop(pos, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < count; i++) {
    const y = rand() * h;
    const th = 1 + rand() * 9;
    const wob = 1 + rand() * 5;
    ctx.beginPath();
    for (let x = -4; x <= w + 4; x += 8) {
      const yy = y + Math.sin(x * 0.012 + i * 1.7) * wob;
      if (x === -4) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    const darkBand = rand() > 0.45;
    ctx.strokeStyle = darkBand
      ? `rgba(${dark}, ${0.03 + rand() * 0.11})`
      : `rgba(${light}, ${0.03 + rand() * 0.10})`;
    ctx.lineWidth = th;
    ctx.stroke();
  }
}

export function createPlanetTexture(name, seed) {
  const w = 1024;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = rng(seed);

  if (name === 'Mercury') {
    ctx.fillStyle = '#8c8379';
    ctx.fillRect(0, 0, w, h);
    noiseWash(ctx, w, h, rand, ['rgba(58,52,46,ALPHA)', 'rgba(168,159,146,ALPHA)', 'rgba(108,98,88,ALPHA)'], 420, 0.16);
    // Craters.
    for (let i = 0; i < 240; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 2 + rand() * 20;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.5), rand() * TAU, 0, TAU);
      ctx.fillStyle = `rgba(50,44,39,${0.10 + rand() * 0.25})`;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - r * 0.12, y - r * 0.16, r * 0.92, r * 0.55, 0, 0, TAU);
      ctx.strokeStyle = `rgba(196,186,172,${0.08 + rand() * 0.18})`;
      ctx.lineWidth = 0.8 + rand() * 1.2;
      ctx.stroke();
    }
  } else if (name === 'Venus') {
    drawBands(ctx, w, h, rand, [
      [0, '#d4b77c'], [0.3, '#e9d2a0'], [0.55, '#d9bd85'], [0.8, '#efd9a9'], [1, '#cfb176'],
    ], 180, '170,130,70', '255,236,190');
    noiseWash(ctx, w, h, rand, ['rgba(255,243,207,ALPHA)', 'rgba(182,140,74,ALPHA)'], 260, 0.11);
    // Soft swirling cloud arcs.
    for (let i = 0; i < 60; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 30 + rand() * 180;
      const ry = 3 + rand() * 14;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.3, 0, TAU);
      ctx.strokeStyle = `rgba(255,246,217,${0.04 + rand() * 0.08})`;
      ctx.lineWidth = 1 + rand() * 4;
      ctx.stroke();
    }
  } else if (name === 'Earth') {
    const ocean = ctx.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0, '#4a7698');
    ocean.addColorStop(0.5, '#224f79');
    ocean.addColorStop(1, '#35698c');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, w, h);
    noiseWash(ctx, w, h, rand, ['rgba(20,60,100,ALPHA)', 'rgba(70,120,150,ALPHA)'], 160, 0.15);
    // Continents as layered irregular blobs.
    const continents = [
      [0.18, 0.34, 120, 90], [0.30, 0.62, 80, 60], [0.52, 0.33, 100, 70],
      [0.60, 0.60, 70, 90], [0.80, 0.40, 130, 80], [0.90, 0.68, 50, 40],
      [0.05, 0.62, 55, 55],
    ];
    for (const [cx, cy, rx, ry] of continents) {
      for (let layer = 0; layer < 5; layer++) {
        ctx.beginPath();
        const n = 16;
        for (let i = 0; i <= n; i++) {
          const a = i / n * TAU;
          const rr = 1 + (rand() - 0.5) * 0.7;
          const x = cx * w + Math.cos(a) * rx * rr * (1 + layer * 0.12);
          const y = cy * h + Math.sin(a) * ry * rr * (1 + layer * 0.12);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        const greens = ['#3c5e33', '#54703c', '#6b7c46', '#8b8452', '#3a5230'];
        ctx.fillStyle = greens[layer % greens.length];
        ctx.globalAlpha = layer === 0 ? 0.9 : 0.35;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // Deserts and polar ice.
    noiseWash(ctx, w, h, rand, ['rgba(196,170,110,ALPHA)', 'rgba(80,100,52,ALPHA)'], 140, 0.12);
    ctx.fillStyle = 'rgba(238,244,248,0.92)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, 6, w * 0.55, 22, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h - 4, w * 0.6, 26, 0, 0, TAU);
    ctx.fill();
    // Cloud wisps.
    for (let i = 0; i < 90; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 18 + rand() * 90;
      const ry = 4 + rand() * 14;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.5, 0, TAU);
      ctx.fillStyle = `rgba(245,250,255,${0.05 + rand() * 0.18})`;
      ctx.fill();
    }
  } else if (name === 'Mars') {
    drawBands(ctx, w, h, rand, [
      [0, '#8e3f2b'], [0.25, '#b15436'], [0.55, '#9c462f'], [0.8, '#ba5f3d'], [1, '#8a3b29'],
    ], 220, '70,30,20', '220,130,90');
    noiseWash(ctx, w, h, rand, ['rgba(84,38,25,ALPHA)', 'rgba(206,120,78,ALPHA)', 'rgba(120,60,40,ALPHA)'], 320, 0.14);
    for (let i = 0; i < 90; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 10 + rand() * 70;
      const ry = 4 + rand() * 24;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 2, 0, TAU);
      ctx.fillStyle = `rgba(70,32,20,${0.04 + rand() * 0.12})`;
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(242,236,228,0.85)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, 0, w * 0.45, 16, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h, w * 0.5, 20, 0, 0, TAU);
    ctx.fill();
  } else if (name === 'Jupiter') {
    drawBands(ctx, w, h, rand, [
      [0, '#c9ab82'], [0.12, '#e6d3b2'], [0.26, '#b98f62'], [0.4, '#efe0c4'],
      [0.54, '#c09f75'], [0.66, '#ecdab8'], [0.8, '#a77d54'], [1, '#d8c19c'],
    ], 260, '96,66,42', '255,244,220');
    noiseWash(ctx, w, h, rand, ['rgba(255,240,214,ALPHA)', 'rgba(150,105,66,ALPHA)', 'rgba(214,160,110,ALPHA)'], 280, 0.1);
    // Great Red Spot.
    ctx.save();
    ctx.translate(w * 0.67, h * 0.63);
    ctx.scale(1.9, 0.85);
    const spot = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    spot.addColorStop(0, 'rgba(158,72,48,0.92)');
    spot.addColorStop(0.6, 'rgba(184,100,66,0.7)');
    spot.addColorStop(1, 'rgba(184,100,66,0)');
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Fine turbulent filaments.
    for (let i = 0; i < 140; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const xx = x + k * 2.2;
        const yy = y + Math.sin(k * 0.35 + i) * 1.8;
        if (k === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.strokeStyle = `rgba(120,84,56,${0.03 + rand() * 0.07})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  } else if (name === 'Saturn') {
    drawBands(ctx, w, h, rand, [
      [0, '#cdb381'], [0.18, '#e9d8ac'], [0.38, '#d3ba88'], [0.58, '#f0e2bc'],
      [0.74, '#c9ae7c'], [1, '#dfcb9f'],
    ], 200, '140,105,62', '255,246,218');
    noiseWash(ctx, w, h, rand, ['rgba(255,246,220,ALPHA)', 'rgba(174,140,90,ALPHA)'], 240, 0.09);
    for (let i = 0; i < 80; i++) {
      const y = rand() * h;
      ctx.beginPath();
      for (let x = -4; x <= w + 4; x += 10) {
        const yy = y + Math.sin(x * 0.006 + i) * 2.4;
        if (x === -4) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = `rgba(255,250,232,${0.03 + rand() * 0.06})`;
      ctx.lineWidth = 0.8 + rand() * 2;
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#9a9a9a';
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle enamel mottling over everything.
  noiseWash(ctx, w, h, rand, ['rgba(255,255,255,ALPHA)', 'rgba(0,0,0,ALPHA)'], 120, 0.035);

  return canvasTexture(c, { anisotropy: 8, repeat: [1, 1] });
}

export function createPlanetMaterial(name, color, seed) {
  const map = createPlanetTexture(name, seed);
  return new THREE.MeshPhysicalMaterial({
    map,
    color,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.2,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.11,
    envMapIntensity: 1.0,
    side: THREE.FrontSide,
  });
}

// ---------------------------------------------------------------------------
// Sun, glow, ring, cartouche
// ---------------------------------------------------------------------------

export function createSunTextures() {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a87c33';
  ctx.fillRect(0, 0, w, h);
  const rand = rng(0x77aa);
  for (let i = 0; i < 900; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 2 + rand() * 18;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rand() > 0.4;
    g.addColorStop(0, warm ? `rgba(255,226,158,${0.10 + rand() * 0.3})` : `rgba(116,76,22,${0.08 + rand() * 0.2})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  const glow = makeCanvas(256, 256);
  const gctx = glow.getContext('2d');
  const rad = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  rad.addColorStop(0, 'rgba(255,239,196,0.9)');
  rad.addColorStop(0.25, 'rgba(255,203,112,0.45)');
  rad.addColorStop(0.6, 'rgba(255,172,70,0.12)');
  rad.addColorStop(1, 'rgba(255,160,50,0)');
  gctx.fillStyle = rad;
  gctx.fillRect(0, 0, 256, 256);
  return {
    surface: canvasTexture(c, { repeat: [2, 1] }),
    glow: canvasTexture(glow, { srgb: true }),
  };
}

export function createRingTexture() {
  const w = 1024;
  const h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#6f5225');
  grad.addColorStop(0.08, '#b18a48');
  grad.addColorStop(0.35, '#d6b573');
  grad.addColorStop(0.5, '#9c7839');
  grad.addColorStop(0.66, '#d9bb7d');
  grad.addColorStop(0.9, '#a27d3e');
  grad.addColorStop(1, '#6b4d23');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const rand = rng(0x3141);
  // Engraved concentric grooves; u runs radially, so vertical lines.
  for (let i = 0; i < 130; i++) {
    const x = rand() * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 2, h);
    const dark = rand() > 0.4;
    ctx.strokeStyle = dark ? `rgba(48,32,12,${0.08 + rand() * 0.25})` : `rgba(255,236,190,${0.05 + rand() * 0.15})`;
    ctx.lineWidth = 0.5 + rand() * 1.8;
    ctx.stroke();
  }
  // Fine circumferential engraving (horizontal lines).
  for (let y = 0; y < h; y += 2 + Math.floor(rand() * 4)) {
    ctx.fillStyle = `rgba(30,20,8,${0.05 + rand() * 0.1})`;
    ctx.fillRect(0, y, w, 0.7);
  }
  return canvasTexture(c, { anisotropy: 8 });
}

export function createCartoucheTexture() {
  const w = 1024;
  const h = 384;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c9a55d');
  g.addColorStop(0.5, '#b58b45');
  g.addColorStop(1, '#9b7436');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const rand = rng(0x1a2b);
  for (let i = 0; i < 500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,238,190,${rand() * 0.05})` : `rgba(50,32,10,${rand() * 0.06})`;
    ctx.fillRect(x, y, 2 + rand() * 30, 1);
  }

  ctx.strokeStyle = 'rgba(60,38,12,0.75)';
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.strokeStyle = 'rgba(255,232,171,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = [
    ['W. FAIRWEATHER & SON', 74, 128],
    ['MAKERS OF PHILOSOPHICAL INSTRUMENTS', 42, 208],
    ['LONDINI · MDCCLXXXIV', 40, 282],
  ];
  for (const [text, size, y] of lines) {
    ctx.font = `${size}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = 'rgba(255,235,180,0.28)';
    ctx.fillText(text, w / 2 + 2, y + 2);
    ctx.fillStyle = 'rgba(55,34,10,0.92)';
    ctx.fillText(text, w / 2, y);
  }
  return canvasTexture(c, { anisotropy: 8 });
}

export function createOrbitMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xb08a4a,
    metalness: 0.9,
    roughness: 0.38,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.1,
  });
}
