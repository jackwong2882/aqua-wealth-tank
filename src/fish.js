import * as THREE from 'three';
import { FISH_SPECIES, TANK_BOUNDS } from './state.js';

// Shared eye, mouth, cheek, hitbox, and selection geometries (reused across all 48 fish)
const SHARED_GEOS = {
  sclera: new THREE.SphereGeometry(0.125, 14, 14),
  iris: new THREE.SphereGeometry(0.095, 12, 12),
  pupil: new THREE.SphereGeometry(0.068, 10, 10),
  sparkleLg: new THREE.SphereGeometry(0.028, 8, 8),
  sparkleSm: new THREE.SphereGeometry(0.015, 6, 6),
  cheek: new THREE.SphereGeometry(0.064, 8, 8),
  mouth: new THREE.TorusGeometry(0.068, 0.024, 8, 16),
  barbel: new THREE.ConeGeometry(0.022, 0.24, 8),
  hitbox: new THREE.SphereGeometry(0.74, 8, 8),
  pufferHitbox: new THREE.SphereGeometry(1.18, 8, 8),
  pufferLid: new THREE.SphereGeometry(0.134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
  pufferBrow: new THREE.BoxGeometry(0.16, 0.032, 0.035),
  pufferCavity: new THREE.SphereGeometry(0.092, 12, 10),
  pufferLipUpper: new THREE.SphereGeometry(0.085, 14, 10),
  pufferLipLower: new THREE.SphereGeometry(0.09, 14, 10),
  pufferTooth: new THREE.BoxGeometry(0.042, 0.052, 0.03),
  selectionRingDefault: new THREE.TorusGeometry(1.05, 0.036, 10, 28),
  selectionRingLarge: new THREE.TorusGeometry(1.25, 0.038, 10, 30),
};
SHARED_GEOS.barbel.rotateX(Math.PI * 0.45);

const SHARED_MATS = {
  eyeSclera: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  eyePupil: new THREE.MeshBasicMaterial({ color: 0x10141c }),
  cheek: new THREE.MeshBasicMaterial({ color: 0xff8ea6, transparent: true, opacity: 0.68 }),
  mouth: new THREE.MeshStandardMaterial({ color: 0xff88a4, roughness: 0.4 }),
  barbel: new THREE.MeshStandardMaterial({ color: 0xff9f40, roughness: 0.35 }),
  pufferLid: new THREE.MeshStandardMaterial({ color: 0x26461b, roughness: 0.45, side: THREE.DoubleSide }),
  pufferBrow: new THREE.MeshBasicMaterial({ color: 0x161914 }),
  pufferCavity: new THREE.MeshBasicMaterial({ color: 0x2b0b15 }),
  pufferLip: new THREE.MeshStandardMaterial({ color: 0xff7a9a, roughness: 0.36 }),
  pufferTooth: new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.28 }),
  // Option B soft aqua rim-outline glow shell (BackSide, shared across all fish)
  rimShell: new THREE.MeshBasicMaterial({
    color: 0xdcfaff,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  }),
  hitbox: new THREE.MeshBasicMaterial({ visible: false }),
};

// Lazily populated per-species geometry/texture/material caches (max 8 species)
const SPECIES_BODY_GEOS = new Map();
const SPECIES_FIN_GEOS = new Map();
const SPECIES_TEXTURES = new Map();
const SPECIES_SHARED_MATS = new Map();
let _bettaSharedMats = null;
let _pufferSpikeCache = null;

const _HIGHLIGHT_EMISSIVE = new THREE.Color(0x28c7ff);
const _ZERO_EMISSIVE = new THREE.Color(0x000000);

const _tmpToTarget = new THREE.Vector3();
const _tmpCohesion = new THREE.Vector3();
const _tmpSep = new THREE.Vector3();
const _tmpAlign = new THREE.Vector3();
const _tmpDiff = new THREE.Vector3();
const _tmpLookTarget = new THREE.Vector3();
const _tmpDummy = new THREE.Object3D();
const _tmpTailLocal = new THREE.Vector3();

function getSpeciesProfile(speciesId) {
  switch (speciesId) {
    case 'guppy':
      return { len: 0.72, h: 0.34, w: 0.24, snoutCurve: 0.88, bellyBoost: 1.12, tailPinch: 0.28, chubbyMult: 1.07 };
    case 'tetra':
      return { len: 0.68, h: 0.31, w: 0.21, snoutCurve: 0.8, bellyBoost: 1.04, tailPinch: 0.25, chubbyMult: 1.07 };
    case 'betta':
      return { len: 0.72, h: 0.27, w: 0.21, snoutCurve: 0.84, bellyBoost: 1.0, tailPinch: 0.26, chubbyMult: 1.07 };
    case 'clownfish':
      return { len: 0.76, h: 0.42, w: 0.28, snoutCurve: 0.92, bellyBoost: 1.1, tailPinch: 0.34, chubbyMult: 1.07 };
    case 'puffer':
      return { len: 0.54, h: 0.5, w: 0.48, snoutCurve: 0.72, bellyBoost: 1.05, tailPinch: 0.55, chubbyMult: 1.0 };
    case 'angelfish':
      return { len: 0.72, h: 0.62, w: 0.19, snoutCurve: 0.74, bellyBoost: 1.0, tailPinch: 0.26, chubbyMult: 1.07 };
    case 'discus':
      return { len: 0.74, h: 0.64, w: 0.21, snoutCurve: 0.9, bellyBoost: 1.08, tailPinch: 0.28, chubbyMult: 1.07 };
    case 'arowana':
      return { len: 1.18, h: 0.34, w: 0.24, snoutCurve: 0.78, bellyBoost: 0.96, tailPinch: 0.28, chubbyMult: 1.07 };
    default:
      return { len: 0.76, h: 0.4, w: 0.26, snoutCurve: 0.88, bellyBoost: 1.05, tailPinch: 0.3, chubbyMult: 1.07 };
  }
}

function seededRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToCss(hexNum, alpha = 1) {
  const c = new THREE.Color(hexNum);
  return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
}

/**
 * Sculpts an organic fish body per species (A+B hybrid proportions) with planar-side UVs
 * (u: 0=tail..1=snout, v: 0=belly..1=dorsal) so scales, gills, and markings stay sharp.
 */
function getSculptedBodyGeometry(speciesId) {
  if (SPECIES_BODY_GEOS.has(speciesId)) return SPECIES_BODY_GEOS.get(speciesId);

  const p = getSpeciesProfile(speciesId);
  const chubbyMult = p.chubbyMult || 1.07; // A+B hybrid: sleek silhouette + cute cozy fullness
  const geo = new THREE.SphereGeometry(0.5, 34, 24);
  const pos = geo.attributes.position;

  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    const tz = oz * 2; // -1 (tail) to +1 (snout)
    const ty = oy * 2; // -1 (belly) to +1 (dorsal)

    let profile;
    if (tz >= 0) {
      profile = Math.pow(Math.max(0.06, 1 - Math.pow(tz, 2.25)), 0.42 * p.snoutCurve);
    } else {
      const backT = -tz;
      profile = Math.max(p.tailPinch, 1 - Math.pow(backT, 1.38) * (1 - p.tailPinch));
    }

    const dorsalArch = ty > 0 ? 1.04 : p.bellyBoost;
    let yOff = speciesId === 'arowana' ? (1 - Math.abs(tz)) * 0.03 : 0;
    if (tz < -0.55) {
      yOff -= (-tz - 0.55) * 0.02;
    }

    const ny = (oy * 2) * p.h * chubbyMult * profile * dorsalArch + yOff;
    const gillBulge = 1 + 0.14 * Math.exp(-Math.pow((tz - 0.32) * 2.5, 2));
    const nx = (ox * 2) * p.w * chubbyMult * profile * gillBulge;
    const nz = tz * p.len;

    pos.setXYZ(i, nx, ny, nz);
    if (nz < minZ) minZ = nz;
    if (nz > maxZ) maxZ = nz;
    if (ny < minY) minY = ny;
    if (ny > maxY) maxY = ny;
  }

  const uv = geo.attributes.uv;
  const spanZ = Math.max(0.001, maxZ - minZ);
  const spanY = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getZ(i) - minZ) / spanZ, (pos.getY(i) - minY) / spanY);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  SPECIES_BODY_GEOS.set(speciesId, geo);
  return geo;
}

function drawSpeciesMarkings(ctx, size, speciesId) {
  if (speciesId === 'clownfish') {
    const bands = [
      { x: 0.71, w: 0.095, bend: -16 },
      { x: 0.44, w: 0.11, bend: -10 },
      { x: 0.16, w: 0.075, bend: -4 },
    ];
    bands.forEach((b) => {
      const cx = b.x * size;
      const halfW = b.w * size * 0.5;
      ctx.fillStyle = '#1b1a22';
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 5, 0);
      ctx.quadraticCurveTo(cx - halfW - 5 + b.bend, size * 0.5, cx - halfW - 5, size);
      ctx.lineTo(cx + halfW + 5, size);
      ctx.quadraticCurveTo(cx + halfW + 5 + b.bend, size * 0.5, cx + halfW + 5, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - halfW, 0);
      ctx.quadraticCurveTo(cx - halfW + b.bend, size * 0.5, cx - halfW, size);
      ctx.lineTo(cx + halfW, size);
      ctx.quadraticCurveTo(cx + halfW + b.bend, size * 0.5, cx + halfW, 0);
      ctx.closePath();
      ctx.fill();
    });
  } else if (speciesId === 'tetra') {
    const redGrad = ctx.createLinearGradient(0, size * 0.5, size * 0.58, size * 0.7);
    redGrad.addColorStop(0, '#ff2a62');
    redGrad.addColorStop(0.65, '#ff4070');
    redGrad.addColorStop(1, 'rgba(255, 64, 112, 0)');
    ctx.fillStyle = redGrad;
    ctx.fillRect(0, size * 0.48, size * 0.62, size * 0.42);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(size * 0.04, size * 0.46);
    ctx.quadraticCurveTo(size * 0.45, size * 0.36, size * 0.9, size * 0.44);
    ctx.strokeStyle = '#47faff';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#d8ffff';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  } else if (speciesId === 'guppy') {
    const tailGlow = ctx.createLinearGradient(0, 0, size * 0.42, 0);
    tailGlow.addColorStop(0, '#5a4a72');
    tailGlow.addColorStop(0.55, 'rgba(255, 168, 60, 0.55)');
    tailGlow.addColorStop(1, 'rgba(255, 168, 60, 0)');
    ctx.fillStyle = tailGlow;
    ctx.fillRect(0, size * 0.25, size * 0.44, size * 0.55);

    ctx.fillStyle = 'rgba(255, 242, 182, 0.58)';
    [
      [0.24, 0.42, 6],
      [0.31, 0.52, 5],
      [0.18, 0.53, 5],
      [0.37, 0.4, 4],
    ].forEach(([ux, vy, r]) => {
      ctx.beginPath();
      ctx.arc(ux * size, vy * size, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (speciesId === 'angelfish') {
    [0.74, 0.54, 0.34, 0.16].forEach((bx, idx) => {
      const cx = bx * size;
      const bw = idx === 1 ? 19 : 14;
      const grad = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
      grad.addColorStop(0, 'rgba(34, 41, 58, 0)');
      grad.addColorStop(0.5, 'rgba(34, 41, 62, 0.85)');
      grad.addColorStop(1, 'rgba(34, 41, 58, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - bw, 0, bw * 2, size);
    });
  } else if (speciesId === 'discus') {
    ctx.save();
    for (let row = 0; row < 9; row++) {
      const baseY = size * (0.14 + row * 0.088);
      ctx.beginPath();
      ctx.moveTo(size * 0.06, baseY);
      ctx.bezierCurveTo(size * 0.32, baseY - 14, size * 0.56, baseY + 14, size * 0.86, baseY - 4);
      ctx.strokeStyle = 'rgba(84, 255, 220, 0.6)';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  } else if (speciesId === 'arowana') {
    const topBand = ctx.createLinearGradient(0, 0, 0, size * 0.34);
    topBand.addColorStop(0, '#a65010');
    topBand.addColorStop(1, 'rgba(255, 190, 46, 0)');
    ctx.fillStyle = topBand;
    ctx.fillRect(0, 0, size, size * 0.34);

    const shine = ctx.createLinearGradient(0, size * 0.35, 0, size * 0.7);
    shine.addColorStop(0, 'rgba(255, 248, 185, 0)');
    shine.addColorStop(0.5, 'rgba(255, 248, 185, 0.38)');
    shine.addColorStop(1, 'rgba(255, 248, 185, 0)');
    ctx.fillStyle = shine;
    ctx.fillRect(size * 0.06, size * 0.35, size * 0.66, size * 0.35);
  } else if (speciesId === 'betta') {
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(size * 0.06, size * (0.24 + i * 0.088));
      ctx.quadraticCurveTo(size * 0.46, size * (0.19 + i * 0.09), size * 0.78, size * (0.28 + i * 0.088));
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(72, 232, 255, 0.34)' : 'rgba(255, 130, 224, 0.26)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }
}

function drawGillLine(ctx, size) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(size * 0.77, size * 0.52, size * 0.22, Math.PI * 0.72, Math.PI * 1.28);
  ctx.strokeStyle = 'rgba(32, 34, 48, 0.38)';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size * 0.77 + 2.4, size * 0.52, size * 0.22, Math.PI * 0.74, Math.PI * 1.25);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.restore();
}

function createPufferTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  // Real-world Green Spotted Puffer: deep forest moss dorsal -> olive flank -> creamy ivory belly
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#162f12');
  grad.addColorStop(0.28, '#284c1b');
  grad.addColorStop(0.54, '#466824');
  grad.addColorStop(0.65, '#9ea87a');
  grad.addColorStop(0.73, '#efeee0');
  grad.addColorStop(1.0, '#d8ddd0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const r = seededRand(4099);
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = 'rgba(130, 152, 48, 0.24)';
    ctx.beginPath();
    ctx.ellipse(r() * size * 0.88, (0.08 + r() * 0.44) * size, 10 + r() * 14, 7 + r() * 9, r() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  [0.36, 0.6].forEach((sx) => {
    const sg = ctx.createRadialGradient(size * sx, size * 0.14, 4, size * sx, size * 0.14, 44);
    sg.addColorStop(0, 'rgba(14, 22, 12, 0.65)');
    sg.addColorStop(1, 'rgba(14, 22, 12, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(size * sx - 48, 0, 96, size * 0.34);
  });

  for (let i = 0; i < 52; i++) {
    const vx = (0.06 + r() * 0.86) * size;
    const vy = (0.04 + r() * 0.57) * size;
    const rad = 5 + r() * 12;
    ctx.fillStyle = 'rgba(145, 168, 72, 0.28)';
    ctx.beginPath();
    ctx.ellipse(vx, vy, rad + 2.5, (rad + 2.5) * (0.82 + r() * 0.32), r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = r() > 0.2 ? 'rgba(15, 20, 14, 0.92)' : 'rgba(28, 34, 22, 0.88)';
    ctx.beginPath();
    ctx.ellipse(vx, vy, rad, rad * (0.8 + r() * 0.36), r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGillLine(ctx, size);

  const bumpSize = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpSize;
  bumpCanvas.height = bumpSize;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, bumpSize, bumpSize);
  const br = seededRand(8821);
  for (let i = 0; i < 180; i++) {
    bctx.fillStyle = br() > 0.5 ? 'rgba(210,210,210,0.22)' : 'rgba(60,60,60,0.22)';
    bctx.beginPath();
    bctx.arc(br() * bumpSize, br() * bumpSize, 2 + br() * 4, 0, Math.PI * 2);
    bctx.fill();
  }

  const finSize = 128;
  const finCanvas = document.createElement('canvas');
  finCanvas.width = finSize;
  finCanvas.height = finSize;
  const fctx = finCanvas.getContext('2d');
  const finGrad = fctx.createLinearGradient(0, finSize * 0.5, finSize, finSize * 0.5);
  finGrad.addColorStop(0.0, 'rgba(61, 90, 39, 0.92)');
  finGrad.addColorStop(1.0, 'rgba(218, 224, 178, 0.52)');
  fctx.fillStyle = finGrad;
  fctx.fillRect(0, 0, finSize, finSize);
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    fctx.beginPath();
    fctx.moveTo(0, finSize * 0.5 + (t - 0.5) * finSize * 0.28);
    fctx.quadraticCurveTo(finSize * 0.5, finSize * 0.5 + (t - 0.5) * finSize * 0.55, finSize, finSize * (0.06 + t * 0.88));
    fctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    fctx.lineWidth = 1.6;
    fctx.stroke();
  }

  const bodyMap = new THREE.CanvasTexture(colorCanvas);
  bodyMap.colorSpace = THREE.SRGBColorSpace;
  bodyMap.anisotropy = 4;

  const bodyBump = new THREE.CanvasTexture(bumpCanvas);
  bodyBump.anisotropy = 4;

  const finMap = new THREE.CanvasTexture(finCanvas);
  finMap.colorSpace = THREE.SRGBColorSpace;
  finMap.anisotropy = 4;

  return { bodyMap, bodyBump, finMap };
}

function getSpeciesTextures(speciesId) {
  if (SPECIES_TEXTURES.has(speciesId)) return SPECIES_TEXTURES.get(speciesId);

  if (speciesId === 'puffer') {
    const pufferBundle = createPufferTextures();
    SPECIES_TEXTURES.set(speciesId, pufferBundle);
    return pufferBundle;
  }

  const sp = FISH_SPECIES[speciesId] || FISH_SPECIES.guppy;
  const size = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  if (speciesId === 'betta') {
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, '#1e0e4e');
    baseGrad.addColorStop(0.35, '#4c22a8');
    baseGrad.addColorStop(0.75, '#862cb8');
    baseGrad.addColorStop(1.0, '#df48a8');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);
  } else {
    // Joyful Option B-inspired color vibrancy + Option A smooth dorsal-to-belly gradient
    const bodyHex = new THREE.Color(sp.bodyColor);
    const brightTop = bodyHex.clone().offsetHSL(0, 0.06, 0.04);
    const darkerBack = bodyHex.clone().multiplyScalar(0.76);
    const lighterBelly = bodyHex.clone().lerp(new THREE.Color(sp.accentColor), 0.74);

    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, `#${darkerBack.getHexString()}`);
    baseGrad.addColorStop(0.32, `#${brightTop.getHexString()}`);
    baseGrad.addColorStop(0.74, `#${bodyHex.getHexString()}`);
    baseGrad.addColorStop(1.0, `#${lighterBelly.getHexString()}`);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);
  }

  drawSpeciesMarkings(ctx, size, speciesId);

  // Refined scalloped scales (balanced A+B subtlety so bright colors stay clean & cute)
  const scaleRadius = speciesId === 'arowana' ? 17 : 12;
  const rowStep = scaleRadius * 0.78;
  const colStep = scaleRadius * 1.18;
  const maxHeadX = size * 0.72;

  for (let row = 0; row * rowStep <= size + scaleRadius; row++) {
    const cy = row * rowStep;
    const offset = (row % 2) * (colStep * 0.5);
    for (let x = 10 + offset; x < maxHeadX; x += colStep) {
      ctx.beginPath();
      ctx.arc(x, cy, scaleRadius * 0.66, -Math.PI * 0.45, Math.PI * 0.45, false);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x - 1.1, cy, scaleRadius * 0.66, -Math.PI * 0.42, Math.PI * 0.42, false);
      ctx.strokeStyle = 'rgba(0, 18, 36, 0.12)';
      ctx.lineWidth = 0.95;
      ctx.stroke();

      bctx.beginPath();
      bctx.arc(x, cy, scaleRadius * 0.54, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(212, 212, 212, 0.24)';
      bctx.fill();
    }
  }

  // Soft curved gill operculum line & highlight
  drawGillLine(ctx, size);

  // Subtle iridescent lateral shimmer line
  ctx.beginPath();
  ctx.moveTo(size * 0.08, size * 0.48);
  ctx.quadraticCurveTo(size * 0.42, size * 0.44, size * 0.68, size * 0.49);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const bodyMap = new THREE.CanvasTexture(colorCanvas);
  bodyMap.colorSpace = THREE.SRGBColorSpace;
  bodyMap.anisotropy = 4;

  const bodyBump = new THREE.CanvasTexture(bumpCanvas);
  bodyBump.anisotropy = 4;

  // Fin 128x128 translucent radial-ray texture
  const finSize = 128;
  const finCanvas = document.createElement('canvas');
  finCanvas.width = finSize;
  finCanvas.height = finSize;
  const fctx = finCanvas.getContext('2d');

  const finColor = new THREE.Color(sp.finColor);
  const edgeColor = new THREE.Color(sp.accentColor);
  const finGrad = fctx.createLinearGradient(0, finSize * 0.5, finSize, finSize * 0.5);
  finGrad.addColorStop(0.0, hexToCss(finColor.getHex(), 0.94));
  finGrad.addColorStop(0.65, hexToCss(edgeColor.getHex(), 0.78));
  finGrad.addColorStop(1.0, hexToCss(edgeColor.getHex(), 0.44));
  fctx.fillStyle = finGrad;
  fctx.fillRect(0, 0, finSize, finSize);

  const rayCount = 14;
  for (let i = 0; i < rayCount; i++) {
    const t = i / (rayCount - 1);
    const yEnd = finSize * (0.06 + t * 0.88);
    fctx.beginPath();
    fctx.moveTo(0, finSize * 0.5 + (t - 0.5) * finSize * 0.28);
    fctx.quadraticCurveTo(finSize * 0.5, finSize * 0.5 + (t - 0.5) * finSize * 0.55, finSize, yEnd);
    fctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    fctx.lineWidth = 1.65;
    fctx.stroke();
  }

  if (speciesId === 'clownfish') {
    const tipGrad = fctx.createLinearGradient(finSize * 0.78, 0, finSize, 0);
    tipGrad.addColorStop(0, 'rgba(20, 20, 24, 0)');
    tipGrad.addColorStop(1, 'rgba(20, 20, 24, 0.82)');
    fctx.fillStyle = tipGrad;
    fctx.fillRect(finSize * 0.76, 0, finSize * 0.24, finSize);
  }

  const finMap = new THREE.CanvasTexture(finCanvas);
  finMap.colorSpace = THREE.SRGBColorSpace;
  finMap.anisotropy = 4;

  const bundle = { bodyMap, bodyBump, finMap };
  SPECIES_TEXTURES.set(speciesId, bundle);
  return bundle;
}

function createPlanarFinGeometry(points, widthSpan = 0.5, heightSpan = 0.5) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 8);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const camber = Math.sin(sx * Math.PI) * 0.016;
    pos.setXYZ(i, camber, sy * heightSpan, -sx * widthSpan);
    uv.setXY(i, Math.min(1, Math.max(0, sx)), Math.min(1, Math.max(0, sy * 0.5 + 0.5)));
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getSpeciesFinGeos(speciesId) {
  if (SPECIES_FIN_GEOS.has(speciesId)) return SPECIES_FIN_GEOS.get(speciesId);

  let tailShapePts;
  let tailLen = 0.55;
  let tailSpan = 0.49;
  if (speciesId === 'guppy') {
    tailShapePts = [[0, 0.14], [0.55, 0.48], [1.0, 0.72], [0.92, 0.0], [1.0, -0.72], [0.55, -0.48], [0, -0.14]];
    tailLen = 0.78;
    tailSpan = 0.65;
  } else if (speciesId === 'angelfish' || speciesId === 'discus') {
    tailShapePts = [[0, 0.16], [0.5, 0.42], [1.0, 0.56], [0.82, 0.0], [1.0, -0.56], [0.5, -0.42], [0, -0.16]];
    tailLen = 0.54;
    tailSpan = 0.56;
  } else if (speciesId === 'arowana') {
    tailShapePts = [[0, 0.14], [0.45, 0.34], [0.95, 0.38], [1.0, 0.0], [0.95, -0.38], [0.45, -0.34], [0, -0.14]];
    tailLen = 0.62;
    tailSpan = 0.45;
  } else if (speciesId === 'puffer') {
    tailShapePts = [[0, 0.12], [0.6, 0.42], [1, 0.34], [1, -0.34], [0.6, -0.42], [0, -0.12]];
    tailLen = 0.32;
    tailSpan = 0.32;
  } else {
    tailShapePts = [[0, 0.14], [0.5, 0.4], [0.98, 0.52], [0.72, 0.0], [0.98, -0.52], [0.5, -0.4], [0, -0.14]];
  }
  const tail = createPlanarFinGeometry(tailShapePts, tailLen, tailSpan);

  let dorsalPts;
  let dorsalW = 0.54;
  let dorsalH = 0.36;
  if (speciesId === 'angelfish') {
    dorsalPts = [[0, 0], [0.32, 0.85], [0.85, 1.05], [1.0, 0.12], [0.7, 0]];
    dorsalW = 0.55;
    dorsalH = 0.58;
  } else if (speciesId === 'arowana') {
    dorsalPts = [[0, 0], [0.22, 0.34], [0.82, 0.48], [1.0, 0.12], [0.85, 0]];
    dorsalW = 0.78;
    dorsalH = 0.28;
  } else if (speciesId === 'clownfish') {
    dorsalPts = [[0, 0], [0.18, 0.52], [0.42, 0.32], [0.68, 0.58], [0.95, 0.24], [0.86, 0]];
    dorsalW = 0.64;
    dorsalH = 0.41;
  } else if (speciesId === 'puffer') {
    dorsalPts = [[0, 0], [0.3, 0.62], [0.8, 0.52], [1, 0]];
    dorsalW = 0.28;
    dorsalH = 0.24;
  } else {
    dorsalPts = [[0, 0], [0.24, 0.55], [0.72, 0.48], [0.96, 0.14], [0.84, 0]];
  }
  const dorsal = createPlanarFinGeometry(dorsalPts, dorsalW, dorsalH);

  const analPts =
    speciesId === 'angelfish'
      ? [[0, 0], [0.35, -0.82], [0.85, -0.96], [0.96, -0.12], [0.7, 0]]
      : [[0, 0], [0.28, -0.38], [0.85, -0.34], [0.94, -0.06], [0.72, 0]];
  const anal = createPlanarFinGeometry(
    analPts,
    speciesId === 'arowana' ? 0.82 : 0.46,
    speciesId === 'angelfish' ? 0.52 : 0.3
  );

  const pecPts = [[0, 0.08], [0.5, 0.36], [1.0, 0.26], [0.9, -0.22], [0.35, -0.16], [0, -0.06]];
  const pectoral = createPlanarFinGeometry(
    pecPts,
    speciesId === 'puffer' ? 0.32 : 0.37,
    speciesId === 'puffer' ? 0.32 : 0.37
  );

  const geos = { tail, dorsal, anal, pectoral };
  SPECIES_FIN_GEOS.set(speciesId, geos);
  return geos;
}

function getSpeciesSharedMats(speciesId) {
  if (SPECIES_SHARED_MATS.has(speciesId)) return SPECIES_SHARED_MATS.get(speciesId);

  const sp = FISH_SPECIES[speciesId] || FISH_SPECIES.guppy;
  const { finMap } = getSpeciesTextures(speciesId);
  const finMat = new THREE.MeshStandardMaterial({
    map: finMap,
    roughness: 0.34,
    metalness: 0.08,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const irisColor =
    speciesId === 'puffer'
      ? new THREE.Color(0x99b82a)
      : new THREE.Color(sp.finColor).lerp(new THREE.Color(0x2d6bff), 0.35);
  const irisMat = new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.24 });

  const bundle = { finMat, irisMat };
  SPECIES_SHARED_MATS.set(speciesId, bundle);
  return bundle;
}

function makeBettaVeilTexture({ c0, c1, c2, c3, rays }) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');

  const grad = g.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, c0);
  grad.addColorStop(0.32, c1);
  grad.addColorStop(0.72, c2);
  grad.addColorStop(1.0, c3);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  for (let i = 0; i < rays; i++) {
    const t = i / (rays - 1);
    const y0 = size * (0.34 + t * 0.32);
    const y1 = size * (0.04 + t * 0.92);
    const yMid = (y0 + y1) * 0.5 + Math.sin(t * Math.PI * 2) * 8;

    g.beginPath();
    g.moveTo(0, y0);
    g.quadraticCurveTo(size * 0.45, yMid, size, y1);
    g.strokeStyle = i % 3 === 0 ? 'rgba(84, 238, 255, 0.42)' : 'rgba(255, 218, 248, 0.34)';
    g.lineWidth = i % 3 === 0 ? 2.1 : 1.4;
    g.stroke();

    g.beginPath();
    g.moveTo(size * 0.52, (yMid + y1) * 0.5);
    g.lineTo(size, Math.min(size, Math.max(0, y1 + (i % 2 === 0 ? 7 : -7))));
    g.strokeStyle = 'rgba(255, 230, 252, 0.28)';
    g.lineWidth = 1.05;
    g.stroke();
  }

  const edgeGlow = g.createLinearGradient(size * 0.86, 0, size, 0);
  edgeGlow.addColorStop(0, 'rgba(255, 255, 255, 0)');
  edgeGlow.addColorStop(0.7, 'rgba(255, 226, 250, 0.38)');
  edgeGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = edgeGlow;
  g.fillRect(size * 0.86, 0, size * 0.14, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getBettaSharedMats() {
  if (_bettaSharedMats) return _bettaSharedMats;

  const mainVeilMat = new THREE.MeshStandardMaterial({
    map: makeBettaVeilTexture({
      c0: '#260f66',
      c1: '#6e2be0',
      c2: '#ff3aa4',
      c3: 'rgba(255, 206, 246, 0.24)',
      rays: 24,
    }),
    roughness: 0.28,
    metalness: 0.12,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const sheerVeilMat = new THREE.MeshStandardMaterial({
    map: makeBettaVeilTexture({
      c0: '#311a7a',
      c1: '#35c2f0',
      c2: '#ff70cc',
      c3: 'rgba(255, 228, 252, 0.16)',
      rays: 18,
    }),
    roughness: 0.3,
    metalness: 0.1,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const pecMat = new THREE.MeshStandardMaterial({
    map: makeBettaVeilTexture({
      c0: 'rgba(162, 120, 255, 0.55)',
      c1: 'rgba(162, 120, 255, 0.48)',
      c2: 'rgba(255, 198, 245, 0.3)',
      c3: 'rgba(255, 220, 250, 0.16)',
      rays: 12,
    }),
    roughness: 0.32,
    metalness: 0.08,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });

  _bettaSharedMats = { mainVeilMat, sheerVeilMat, pecMat };
  return _bettaSharedMats;
}

/**
 * Builds a subdivided 3D flowing silk veil mesh with pre-allocated Float32Array
 * wave buffers (zero per-frame allocations in update()).
 */
function createFlowingVeilFin({
  segU = 12,
  segV = 10,
  material,
  mapPoint,
  waveSpeed = 2.4,
  waveLen = 3.6,
  amp1 = 0.16,
  amp2 = 0.08,
  drape = 0.05,
  phase = 0,
}) {
  const cols = segU + 1;
  const rows = segV + 1;
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const restPos = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const uArr = new Float32Array(count);
  const vArr = new Float32Array(count);

  let ptr = 0;
  let uvPtr = 0;
  for (let iv = 0; iv < rows; iv++) {
    const vNorm = iv / segV;
    const v = vNorm * 2 - 1;
    for (let iu = 0; iu < cols; iu++) {
      const u = iu / segU;
      const idx = iv * cols + iu;
      uArr[idx] = u;
      vArr[idx] = v;
      const [px, py, pz] = mapPoint(u, v);
      restPos[ptr] = px;
      restPos[ptr + 1] = py;
      restPos[ptr + 2] = pz;
      positions[ptr] = px;
      positions[ptr + 1] = py;
      positions[ptr + 2] = pz;
      uvs[uvPtr] = u;
      uvs[uvPtr + 1] = vNorm;
      ptr += 3;
      uvPtr += 2;
    }
  }

  const indices = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  return {
    mesh,
    geometry: geo,
    update(t) {
      const arr = posAttr.array;
      for (let i = 0; i < count; i++) {
        const u = uArr[i];
        const v = vArr[i];
        const uSq = u * u;
        const p3 = i * 3;
        const w1 = Math.sin(t * waveSpeed - u * waveLen + phase);
        const w2 = Math.sin(t * (waveSpeed * 1.38) - u * (waveLen * 1.35) + v * 2.5 + phase);
        const dy = Math.cos(t * (waveSpeed * 0.85) - u * 3.0 + v * 1.9 + phase);
        arr[p3] = restPos[p3] + w1 * uSq * amp1 + w2 * uSq * amp2;
        arr[p3 + 1] = restPos[p3 + 1] - uSq * drape + dy * uSq * 0.045;
        arr[p3 + 2] = restPos[p3 + 2] * (1 - 0.045 * Math.abs(w1) * uSq);
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

function getPufferSharedSpikes(prof) {
  if (_pufferSpikeCache) return _pufferSpikeCache;

  const spikeGeo = new THREE.ConeGeometry(0.032, 0.46, 6);
  spikeGeo.translate(0, 0.19, 0);

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  const sg = g.createLinearGradient(0, 64, 0, 0);
  sg.addColorStop(0.0, '#e8e2c4');
  sg.addColorStop(0.58, '#c5c79e');
  sg.addColorStop(1.0, '#1e281a');
  g.fillStyle = sg;
  g.fillRect(0, 0, 64, 64);

  const spikeTex = new THREE.CanvasTexture(canvas);
  spikeTex.colorSpace = THREE.SRGBColorSpace;
  const spikeMat = new THREE.MeshStandardMaterial({ map: spikeTex, roughness: 0.44 });

  const matrices = [];
  const N = 120;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const spPos = new THREE.Vector3();
  const spScale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const th = i * 2.399963;
    const d = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr);
    // Keep front face (eyes, brows, funny mouth) and pectoral fin sockets spike-free
    if (d.z > 0.42 && d.y > -0.52 && d.y < 0.72) continue;
    if (Math.abs(d.x) > 0.72 && d.z > -0.12 && d.z < 0.46 && d.y > -0.35 && d.y < 0.12) continue;
    q.setFromUnitVectors(up, d);
    spPos.set(d.x * prof.w * 0.93, d.y * prof.h * 0.93, d.z * prof.len * 0.93);
    m4.compose(spPos, q, spScale);
    matrices.push(m4.clone());
  }

  _pufferSpikeCache = { spikeGeo, spikeMat, matrices };
  return _pufferSpikeCache;
}

/**
 * Represents a single 3D fish with Option A+B hybrid sculpted procedural mesh,
 * iridescent scale texture, translucent fin rays, soft rim highlight, swimming &
 * schooling AI, bottom resting, natural hunger threshold (< 50%), and selection highlight.
 */
export class FishEntity {
  constructor(scene, data) {
    this.scene = scene;
    this.id = data.id;
    this.name = typeof data.name === 'string' ? data.name : '';
    this.speciesId = data.species;
    this.species = FISH_SPECIES[data.species] || FISH_SPECIES.guppy;
    this.level = data.level || 1;
    this.xp = data.xp || 0;
    this.ageSec = Math.max(0, Number(data.ageSec) || 0);

    // Hunger: 1.0 = completely full, 0.0 = very hungry; start around 35%-60%
    this.fullness = 0.35 + Math.random() * 0.25;
    this.digestionTimers = [];
    this.chompTimer = 0;
    this.wiggleTimer = 0;
    this.swimPhase = Math.random() * Math.PI * 2;
    this.selected = false;

    // ~70% of fish naturally school with same species; ~30% roam freely
    this.isSchooler = Math.random() < 0.7;
    this.behavior = 'wander'; // 'wander' | 'rest'
    this.restTimer = 0;
    this.restCooldown = 5 + Math.random() * 10;

    this.group = new THREE.Group();
    this.tailPivot = new THREE.Group();
    this.caudalPivot = new THREE.Group();
    this.leftFinPivot = new THREE.Group();
    this.rightFinPivot = new THREE.Group();
    this.mouthMesh = null;
    this.selectionRing = null;
    this.hitbox = null;
    this._ownedMaterials = [];
    this._ownedGeometries = [];
    this._bettaVeils = null;
    this._puffer = null;
    this._tailWorldLocalZ = -0.68;

    this._buildMesh();
    this._applyLevelScale();

    this.position = this.group.position;
    this.position.set(
      (Math.random() - 0.5) * (TANK_BOUNDS.width - 3),
      (Math.random() - 0.5) * (TANK_BOUNDS.height - 2.8),
      (Math.random() - 0.5) * (TANK_BOUNDS.depth - 2.6)
    );

    this.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 0.4,
      (Math.random() - 0.5) * 2
    ).normalize().multiplyScalar(this.species.speed);

    this.wanderTarget = this._randomTankPoint();
    this.wanderTimer = 1.5 + Math.random() * 2.5;
    this._lastProgressPos = this.position.clone();
    this._stuckTimer = 0;

    this.scene.add(this.group);
  }

  _buildMesh() {
    const spId = this.species.id;
    const prof = getSpeciesProfile(spId);
    const bodyGeo = getSculptedBodyGeometry(spId);
    const finGeos = getSpeciesFinGeos(spId);
    const { bodyMap, bodyBump } = getSpeciesTextures(spId);
    const { finMat, irisMat } = getSpeciesSharedMats(spId);

    // Owned per-fish body material solely to isolate setSelected() emissive glow
    this.bodyMat = new THREE.MeshStandardMaterial({
      map: bodyMap,
      bumpMap: bodyBump,
      bumpScale: spId === 'puffer' ? 0.012 : 0.0085,
      roughness: spId === 'betta' ? 0.25 : spId === 'puffer' ? 0.42 : 0.32,
      metalness: spId === 'betta' ? 0.26 : spId === 'puffer' ? 0.05 : 0.13,
    });
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ef8ff,
      transparent: true,
      opacity: 0.88,
    });
    this._ownedMaterials.push(this.bodyMat, this.ringMat);

    // Puffer mounts its body/fins/eyes/spikes inside pufferInflateGroup so it pops 2.75x when clicked
    const visualHost = spId === 'puffer' ? new THREE.Group() : this.group;
    if (spId === 'puffer') {
      this.group.add(visualHost);
    }

    const body = new THREE.Mesh(bodyGeo, this.bodyMat);
    body.castShadow = true;
    visualHost.add(body);

    // Option B luminous rim-outline shell so fish pop cleanly against daylight water
    const rimMesh = new THREE.Mesh(bodyGeo, SHARED_MATS.rimShell);
    rimMesh.scale.set(1.045, 1.038, 1.028);
    visualHost.add(rimMesh);

    this._tailWorldLocalZ = -prof.len * 0.92;

    if (spId === 'betta') {
      this._buildBettaFins(prof, finGeos);
      this._attachCuteFace(visualHost, spId, prof, irisMat, 0.96);
    } else if (spId === 'puffer') {
      this._buildPufferFeatures(visualHost, prof, finGeos, finMat, irisMat);
    } else {
      // Dorsal fin seated cleanly into dorsal ridge
      const dorsalY =
        spId === 'angelfish'
          ? prof.h * 0.78
          : spId === 'arowana'
          ? prof.h * 0.8
          : prof.h * 0.87;
      const dorsalZ = spId === 'arowana' ? -0.18 : 0.16;
      const dorsalMesh = new THREE.Mesh(finGeos.dorsal, finMat);
      dorsalMesh.position.set(0, dorsalY, dorsalZ);
      visualHost.add(dorsalMesh);

      // Anal / ventral fin
      const analMesh = new THREE.Mesh(finGeos.anal, finMat);
      analMesh.position.set(0, -prof.h * 0.76, spId === 'arowana' ? -0.12 : -0.1);
      visualHost.add(analMesh);

      // 2-segment articulated tail pivot at back (-Z is tail, +Z is head forward)
      this.tailPivot.position.set(0, 0, this._tailWorldLocalZ);
      this.caudalPivot.position.set(0, 0, -0.05);
      this.tailPivot.add(this.caudalPivot);
      this.caudalPivot.add(new THREE.Mesh(finGeos.tail, finMat));
      visualHost.add(this.tailPivot);

      this._attachPectoralFins(visualHost, prof, finGeos.pectoral, finMat);
      this._attachCuteFace(visualHost, spId, prof, irisMat, 1.06);
    }

    // Golden Arowana signature snout barbels
    if (spId === 'arowana') {
      [-0.045, 0.045].forEach((bx) => {
        const barbel = new THREE.Mesh(SHARED_GEOS.barbel, SHARED_MATS.barbel);
        barbel.position.set(bx, -0.08, prof.len * 1.05);
        barbel.rotation.y = bx < 0 ? -0.25 : 0.25;
        this.group.add(barbel);
      });
    }

    // Selection highlight ring (visible only when selected in inspector)
    const ringGeo = spId === 'arowana' ? SHARED_GEOS.selectionRingLarge : SHARED_GEOS.selectionRingDefault;
    this.selectionRing = new THREE.Mesh(ringGeo, this.ringMat);
    this.selectionRing.rotation.x = Math.PI / 2;
    this.selectionRing.visible = false;
    this.group.add(this.selectionRing);

    // Click hitbox for inspecting, selling, or poking pufferfish
    this.hitbox = new THREE.Mesh(
      spId === 'puffer' ? SHARED_GEOS.pufferHitbox : SHARED_GEOS.hitbox,
      SHARED_MATS.hitbox
    );
    this.hitbox.userData.fishRef = this;
    this.group.add(this.hitbox);
  }

  _attachPectoralFins(hostGroup, prof, pecGeo, pecMat) {
    const pecX = prof.w * 0.9;
    const pecZ = prof.len * 0.32;
    const pecY = -prof.h * 0.16;

    this.leftFinPivot.position.set(-pecX, pecY, pecZ);
    const lFin = new THREE.Mesh(pecGeo, pecMat);
    lFin.rotation.y = 0.52;
    lFin.rotation.x = 0.14;
    this.leftFinPivot.add(lFin);
    hostGroup.add(this.leftFinPivot);

    this.rightFinPivot.position.set(pecX, pecY, pecZ);
    const rFin = new THREE.Mesh(pecGeo, pecMat);
    rFin.rotation.y = -0.52;
    rFin.rotation.x = 0.14;
    this.rightFinPivot.add(rFin);
    hostGroup.add(this.rightFinPivot);
  }

  _attachCuteFace(hostGroup, spId, prof, irisMat, eyeScale) {
    const eyeZ = prof.len * 0.56;
    const eyeY = prof.h * 0.24;
    const eyeX = prof.w * (spId === 'angelfish' || spId === 'discus' ? 0.82 : spId === 'betta' ? 0.76 : 0.72);

    [-eyeX, eyeX].forEach((ex, idx) => {
      const sign = ex < 0 ? -1 : 1;

      const sclera = new THREE.Mesh(SHARED_GEOS.sclera, SHARED_MATS.eyeSclera);
      sclera.scale.set(0.82 * eyeScale, eyeScale, eyeScale);
      sclera.position.set(ex, eyeY, eyeZ);
      hostGroup.add(sclera);

      const iris = new THREE.Mesh(SHARED_GEOS.iris, irisMat);
      iris.scale.set(0.75 * eyeScale, eyeScale, eyeScale);
      iris.position.set(ex + sign * 0.032 * eyeScale, eyeY, eyeZ + 0.036);
      hostGroup.add(iris);

      // Slight cute goofy asymmetrical pupil placement
      const pupil = new THREE.Mesh(SHARED_GEOS.pupil, SHARED_MATS.eyePupil);
      pupil.scale.set(0.78 * eyeScale, eyeScale, eyeScale);
      pupil.position.set(
        ex + sign * 0.052 * eyeScale,
        eyeY + (idx === 0 ? 0.009 : -0.006),
        eyeZ + 0.058
      );
      hostGroup.add(pupil);

      const sp1 = new THREE.Mesh(SHARED_GEOS.sparkleLg, SHARED_MATS.eyeSclera);
      sp1.position.set(ex + sign * 0.08 * eyeScale, eyeY + 0.038 * eyeScale, eyeZ + 0.09);
      hostGroup.add(sp1);

      const sp2 = new THREE.Mesh(SHARED_GEOS.sparkleSm, SHARED_MATS.eyeSclera);
      sp2.position.set(ex + sign * 0.068 * eyeScale, eyeY - 0.028 * eyeScale, eyeZ + 0.095);
      hostGroup.add(sp2);

      const cheek = new THREE.Mesh(SHARED_GEOS.cheek, SHARED_MATS.cheek);
      cheek.scale.set(0.65, 0.48, 0.72);
      cheek.position.set(ex + sign * 0.038, eyeY - 0.145, eyeZ - 0.03);
      hostGroup.add(cheek);
    });

    this.mouthMesh = new THREE.Mesh(SHARED_GEOS.mouth, SHARED_MATS.mouth);
    this.mouthMesh.position.set(0, -prof.h * 0.12, prof.len * 0.96);
    this.mouthMesh.scale.set(1, 0.92, 1);
    hostGroup.add(this.mouthMesh);
  }

  _buildBettaFins(prof, finGeos) {
    const { mainVeilMat, sheerVeilMat, pecMat } = getBettaSharedMats();
    const veils = [];

    const caudalPrimary = createFlowingVeilFin({
      segU: 14,
      segV: 12,
      material: mainVeilMat,
      waveSpeed: 2.35,
      waveLen: 3.9,
      amp1: 0.2,
      amp2: 0.1,
      drape: 0.06,
      phase: 0,
      mapPoint(u, v) {
        const theta = v * (Math.PI * 0.51);
        const ruffle = 1 + 0.045 * Math.sin(v * 7.0 * Math.PI);
        const r = 0.05 + u * 1.48 * ruffle;
        const rx = Math.sin(v * 5.5 * Math.PI) * 0.065 * Math.pow(u, 1.15);
        const ry = Math.sin(theta) * r + v * 0.1 * (1 - u);
        const rz = -Math.cos(theta) * r * (1 - 0.06 * Math.abs(v)) - 0.02 * (1 - v * v);
        return [rx, ry, rz];
      },
    });
    caudalPrimary.mesh.position.set(0, 0, -prof.len * 0.86);
    this.group.add(caudalPrimary.mesh);
    veils.push(caudalPrimary);

    const caudalOverlay = createFlowingVeilFin({
      segU: 10,
      segV: 9,
      material: sheerVeilMat,
      waveSpeed: 2.35,
      waveLen: 4.3,
      amp1: 0.23,
      amp2: 0.11,
      drape: 0.08,
      phase: 0.65,
      mapPoint(u, v) {
        const theta = v * (Math.PI * 0.45);
        const ruffle = 1 + 0.06 * Math.cos(v * 6.0 * Math.PI);
        const r = 0.05 + u * 1.32 * ruffle;
        const rx = -Math.sin(v * 4.5 * Math.PI) * 0.075 * Math.pow(u, 1.1) + 0.025 * u;
        const ry = Math.sin(theta) * r + v * 0.08 * (1 - u);
        const rz = -Math.cos(theta) * r - 0.03;
        return [rx, ry, rz];
      },
    });
    caudalOverlay.mesh.position.set(0, 0, -prof.len * 0.85);
    this.group.add(caudalOverlay.mesh);
    veils.push(caudalOverlay);

    const dorsalVeil = createFlowingVeilFin({
      segU: 10,
      segV: 8,
      material: mainVeilMat,
      waveSpeed: 2.5,
      waveLen: 3.4,
      amp1: 0.14,
      amp2: 0.07,
      drape: 0.03,
      phase: 0.45,
      mapPoint(u, v) {
        const rootZ = v * 0.3;
        const tipZ = v * 0.48 - 0.62;
        const tipY = 0.66 - (1 - (v + 1) * 0.5) * 0.18 + Math.sin(v * 4.0 * Math.PI) * 0.03;
        const rx = Math.sin(v * 4.0 * Math.PI) * 0.04 * Math.pow(u, 1.2);
        const ry = u * tipY;
        const rz = rootZ + (tipZ - rootZ) * Math.pow(u, 1.12);
        return [rx, ry, rz];
      },
    });
    dorsalVeil.mesh.position.set(0, prof.h * 0.78, -0.05);
    this.group.add(dorsalVeil.mesh);
    veils.push(dorsalVeil);

    const analVeil = createFlowingVeilFin({
      segU: 10,
      segV: 8,
      material: mainVeilMat,
      waveSpeed: 2.4,
      waveLen: 3.6,
      amp1: 0.15,
      amp2: 0.07,
      drape: 0.05,
      phase: 1.05,
      mapPoint(u, v) {
        const rootZ = v * 0.34;
        const tipZ = v * 0.54 - 0.68;
        const tipY = -0.68 + Math.sin(v * 4.5 * Math.PI) * 0.03;
        const rx = Math.sin(v * 4.5 * Math.PI) * 0.045 * Math.pow(u, 1.2);
        const ry = u * tipY;
        const rz = rootZ + (tipZ - rootZ) * Math.pow(u, 1.1);
        return [rx, ry, rz];
      },
    });
    analVeil.mesh.position.set(0, -prof.h * 0.72, -0.1);
    this.group.add(analVeil.mesh);
    veils.push(analVeil);

    [-0.045, 0.045].forEach((vx, idx) => {
      const tassel = createFlowingVeilFin({
        segU: 8,
        segV: 3,
        material: sheerVeilMat,
        waveSpeed: 2.9,
        waveLen: 3.1,
        amp1: 0.1,
        amp2: 0.04,
        drape: 0.04,
        phase: idx * 1.2 + 0.5,
        mapPoint(u, v) {
          const taper = (1 - u * 0.65) * 0.06;
          const rx = (vx < 0 ? -1 : 1) * u * 0.08 + Math.sin(u * 4.0) * 0.025;
          const ry = -u * 0.62;
          const rz = -u * 0.34 + v * taper;
          return [rx, ry, rz];
        },
      });
      tassel.mesh.position.set(vx, -prof.h * 0.76, prof.len * 0.24);
      this.group.add(tassel.mesh);
      veils.push(tassel);
    });

    this._attachPectoralFins(this.group, prof, finGeos.pectoral, pecMat);
    for (const v of veils) {
      this._ownedGeometries.push(v.geometry);
    }
    this._bettaVeils = veils;
  }

  _buildPufferFeatures(inflateGroup, prof, finGeos, finMat, irisMat) {
    const { spikeGeo, spikeMat, matrices } = getPufferSharedSpikes(prof);
    const spikeGroup = new THREE.Group();
    spikeGroup.scale.setScalar(0.001);
    const spikesMesh = new THREE.InstancedMesh(spikeGeo, spikeMat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      spikesMesh.setMatrixAt(i, matrices[i]);
    }
    spikeGroup.add(spikesMesh);
    inflateGroup.add(spikeGroup);

    const dorsalMesh = new THREE.Mesh(finGeos.dorsal, finMat);
    dorsalMesh.position.set(0, prof.h * 0.78, -0.26);
    inflateGroup.add(dorsalMesh);

    this.tailPivot.position.set(0, 0, this._tailWorldLocalZ);
    this.tailPivot.add(new THREE.Mesh(finGeos.tail, finMat));
    inflateGroup.add(this.tailPivot);

    this._attachPectoralFins(inflateGroup, prof, finGeos.pectoral, finMat);

    // Goofy eyes + half-droopy chill eyelids + grumpy eyebrows + puffy blush cheeks
    const eyeConfigs = [];
    const blushCheeks = [];
    [-prof.w * 0.67, prof.w * 0.67].forEach((ex, idx) => {
      const sign = ex < 0 ? -1 : 1;
      const eye = new THREE.Group();
      eye.position.set(ex, prof.h * 0.26, prof.len * 0.5);

      const sc = new THREE.Mesh(SHARED_GEOS.sclera, SHARED_MATS.eyeSclera);
      sc.scale.set(0.84, 1, 1);
      const ir = new THREE.Mesh(SHARED_GEOS.iris, irisMat);
      ir.scale.set(0.76, 0.92, 0.92);
      ir.position.set(sign * 0.03, 0, 0.032);

      // Proudly forward of iris so shock-shrink keeps crisp dark pupils visible
      const pupilGrp = new THREE.Group();
      pupilGrp.position.set(sign * 0.068, idx === 0 ? 0.012 : -0.012, 0.088);
      const pu = new THREE.Mesh(SHARED_GEOS.pupil, SHARED_MATS.eyePupil);
      pu.scale.set(0.82, 0.95, 0.75);
      const s1 = new THREE.Mesh(SHARED_GEOS.sparkleLg, SHARED_MATS.eyeSclera);
      s1.position.set(sign * 0.026, 0.028, 0.044);
      pupilGrp.add(pu, s1);

      const eyelid = new THREE.Mesh(SHARED_GEOS.pufferLid, SHARED_MATS.pufferLid);
      eyelid.scale.set(0.88, 0.88, 1.04);
      eyelid.rotation.x = -0.15;

      const brow = new THREE.Mesh(SHARED_GEOS.pufferBrow, SHARED_MATS.pufferBrow);
      brow.position.set(sign * 0.03, 0.165, 0.06);
      brow.rotation.z = sign * -0.45;
      brow.scale.setScalar(0.001);

      eye.add(sc, ir, pupilGrp, eyelid, brow);
      eye.scale.setScalar(1.08);
      inflateGroup.add(eye);
      eyeConfigs.push({ eye, pupilGrp, eyelid, brow });

      const ch = new THREE.Mesh(SHARED_GEOS.cheek, SHARED_MATS.cheek);
      ch.scale.set(0.7, 0.52, 0.72);
      ch.position.set(ex + sign * 0.035, prof.h * 0.04, prof.len * 0.44);
      inflateGroup.add(ch);
      blushCheeks.push(ch);
    });

    // Hilarious funny mouth: plump coral duck lips + dark cavity + 2 ivory buck teeth
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -prof.h * 0.16, prof.len * 0.94);

    const cavity = new THREE.Mesh(SHARED_GEOS.pufferCavity, SHARED_MATS.pufferCavity);
    cavity.scale.set(1.0, 0.65, 0.45);
    cavity.position.set(0, -0.005, -0.015);
    mouthGroup.add(cavity);

    const upperLip = new THREE.Mesh(SHARED_GEOS.pufferLipUpper, SHARED_MATS.pufferLip);
    upperLip.scale.set(1.38, 0.52, 0.85);
    upperLip.position.set(0, 0.042, 0.01);

    const lowerLip = new THREE.Mesh(SHARED_GEOS.pufferLipLower, SHARED_MATS.pufferLip);
    lowerLip.scale.set(1.42, 0.58, 0.92);
    lowerLip.position.set(0, -0.045, 0.015);

    const leftTooth = new THREE.Mesh(SHARED_GEOS.pufferTooth, SHARED_MATS.pufferTooth);
    leftTooth.position.set(-0.025, 0.008, 0.048);
    leftTooth.rotation.z = 0.06;
    const rightTooth = new THREE.Mesh(SHARED_GEOS.pufferTooth, SHARED_MATS.pufferTooth);
    rightTooth.position.set(0.025, 0.008, 0.048);
    rightTooth.rotation.z = -0.06;

    mouthGroup.add(upperLip, lowerLip, leftTooth, rightTooth);
    inflateGroup.add(mouthGroup);

    this._puffer = {
      inflateGroup,
      spikeGroup,
      spikesMesh,
      eyeConfigs,
      blushCheeks,
      mouthGroup,
      cavity,
      upperLip,
      lowerLip,
      leftTooth,
      rightTooth,
      state: 'idle', // 'idle' | 'inflated' (5s) | 'cooldown' (20s)
      timer: 0,
      s: 1,
      v: 0,
      target: 1,
      shakeTimer: 0,
    };
  }

  /**
   * Triggers Mode-B pufferfish puff (5s inflated + 20s cooldown). Pure fun, zero money.
   */
  triggerPufferPoke() {
    if (!this._puffer) return null;
    const p = this._puffer;
    if (p.state === 'idle') {
      p.state = 'inflated';
      p.timer = 5.0;
      p.target = 2.75;
      this.behavior = 'wander';
      this.restTimer = 0;
      return { status: 'inflated' };
    }
    p.shakeTimer = 0.42;
    return { status: p.state, remaining: Math.ceil(p.timer) };
  }

  _applyLevelScale() {
    const levelBoost = 1 + Math.min(this.level - 1, 5) * 0.11;
    this.baseScale = this.species.scale * levelBoost;
    this.group.scale.setScalar(this.baseScale);
  }

  setSelected(isSelected) {
    this.selected = Boolean(isSelected);
    if (this.selectionRing) {
      this.selectionRing.visible = this.selected;
    }
    this.bodyMat.emissive.copy(this.selected ? _HIGHLIGHT_EMISSIVE : _ZERO_EMISSIVE);
    this.bodyMat.emissiveIntensity = this.selected ? 0.38 : 0;
  }

  _isPointInsideObstacle(x, y, z, obstacles, clearance = 0.65) {
    if (!obstacles) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (y < obs.yMax + clearance && Math.hypot(x - obs.x, z - obs.z) < obs.r + clearance) {
        return true;
      }
    }
    return false;
  }

  _randomTankPoint(nearBottom = false, obstacles = null) {
    const padX = 1.15;
    const padZ = 1.05;
    for (let attempt = 0; attempt < 12; attempt++) {
      const y = nearBottom
        ? TANK_BOUNDS.sandY + 0.58 + Math.random() * 0.55
        : TANK_BOUNDS.sandY + 0.9 + Math.random() * (TANK_BOUNDS.waterTopY - TANK_BOUNDS.sandY - 1.6);
      const x = (Math.random() - 0.5) * (TANK_BOUNDS.width - padX * 2);
      const z = (Math.random() - 0.5) * (TANK_BOUNDS.depth - padZ * 2);
      if (!this._isPointInsideObstacle(x, y, z, obstacles, 0.7)) {
        return new THREE.Vector3(x, y, z);
      }
    }
    return new THREE.Vector3(
      (Math.random() - 0.5) * (TANK_BOUNDS.width - padX * 2),
      TANK_BOUNDS.waterTopY - 1.1,
      (Math.random() - 0.5) * (TANK_BOUNDS.depth - padZ * 2)
    );
  }

  pushOutOfObstacles(obstacles) {
    if (!obstacles || obstacles.length === 0) return;
    const fishR = Math.max(0.45, this.baseScale * 0.72);
    const maxX = TANK_BOUNDS.halfW - 0.75;
    const maxZ = TANK_BOUNDS.halfD - 0.75;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (this.position.y >= obs.yMax + fishR * 0.75) continue;
      const dx = this.position.x - obs.x;
      const dz = this.position.z - obs.z;
      const hDist = Math.hypot(dx, dz);
      const minR = obs.r + fishR;
      if (hDist >= minR) continue;

      const overTopGap = obs.yMax + fishR * 0.75 - this.position.y;
      const sideGap = minR - hDist;
      const nx = hDist > 0.001 ? dx / hDist : 0;
      const nz = hDist > 0.001 ? dz / hDist : 1;
      const candX = obs.x + nx * minR;
      const candZ = obs.z + nz * minR;
      const hitsGlass = Math.abs(candX) > maxX - 0.15 || Math.abs(candZ) > maxZ - 0.15;

      if ((overTopGap < sideGap * 0.95 || hitsGlass) && obs.yMax + fishR < TANK_BOUNDS.waterTopY - 0.35) {
        this.position.y = obs.yMax + fishR * 0.75;
        if (this.velocity.y < 0) this.velocity.y = Math.abs(this.velocity.y) * 0.5 + 0.35;
      } else if (hitsGlass) {
        // Steer inward toward open tank interior instead of wedging against glass wall
        const inX = -obs.x;
        const inZ = 1.0 - obs.z;
        const inLen = Math.hypot(inX, inZ) || 1;
        const ix = inX / inLen;
        const iz = inZ / inLen;
        this.position.x = obs.x + ix * minR;
        this.position.z = obs.z + iz * minR;
        this.velocity.x = ix * this.species.speed * 0.85;
        this.velocity.z = iz * this.species.speed * 0.85;
      } else {
        this.position.x = candX;
        this.position.z = candZ;
        const vn = this.velocity.x * nx + this.velocity.z * nz;
        if (vn < 0) {
          this.velocity.x -= 1.45 * vn * nx;
          this.velocity.z -= 1.45 * vn * nz;
        }
      }
    }
  }

  isHungry() {
    return this.fullness < 0.5;
  }

  isVeryHungry() {
    return this.fullness < 0.25;
  }

  getTailWorldPosition() {
    _tmpTailLocal.set(0, -0.06, this._tailWorldLocalZ);
    return _tmpTailLocal.applyMatrix4(this.group.matrixWorld).clone();
  }

  eatPellet(pellet, digestionSpeed, onLevelUp) {
    this.fullness = Math.min(1.0, this.fullness + pellet.nutrition);
    this.chompTimer = 0.28;
    this.behavior = 'wander';
    this.restTimer = 0;

    // Schedule money poop after digestion!
    const delay = (2.8 + Math.random() * 1.6) / digestionSpeed;
    this.digestionTimers.push({
      remaining: delay,
      foodBonus: pellet.valueMultiplier,
    });

    // XP & level growth
    this.xp += 1;
    const nextThreshold = this.level * 4;
    if (this.xp >= nextThreshold && this.level < 5) {
      this.xp = 0;
      this.level += 1;
      this._applyLevelScale();
      if (onLevelUp) onLevelUp(this);
    }
  }

  update(dt, elapsed, { pellets, allFish, obstacles = null, digestionSpeed, heaterTier, onEatPellet, onPooMoney, onLevelUp, onPufferDeflate }) {
    this.ageSec += dt;

    // Hunger slowly drains
    const drainRate = 0.022;
    this.fullness = Math.max(0.05, this.fullness - drainRate * dt);

    // Check pending money drops
    for (let i = this.digestionTimers.length - 1; i >= 0; i--) {
      this.digestionTimers[i].remaining -= dt;
      if (this.digestionTimers[i].remaining <= 0) {
        const dropInfo = this.digestionTimers.splice(i, 1)[0];
        this.wiggleTimer = 0.45;
        onPooMoney(this, dropInfo.foodBonus);
      }
    }

    // Only chase & eat food when fullness is under 50%
    let targetPellet = null;
    if (pellets.length > 0 && this.fullness < 0.5) {
      let bestDist = Infinity;
      for (const p of pellets) {
        if (p.eaten) continue;
        if (this._isPointInsideObstacle(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, obstacles, 0.35)) {
          continue;
        }
        const d = this.position.distanceToSquared(p.mesh.position);
        if (d < bestDist) {
          bestDist = d;
          targetPellet = p;
        }
      }
    }

    const pepBoost = 1 + heaterTier * 0.08;
    const agility = this.species.agility || 1.0;
    let desiredSpeed = this.species.speed * pepBoost;
    if (this._puffer && this._puffer.target > 1.5) {
      desiredSpeed *= 0.24; // Inflated puffer drifts comically slowly
    }
    let targetPos = this.wanderTarget;

    if (targetPellet) {
      this.behavior = 'wander';
      this.restTimer = 0;
      targetPos = targetPellet.mesh.position;
      desiredSpeed *= this.isHungry() ? 1.52 : 1.24;
      if (this.position.distanceTo(targetPellet.mesh.position) < 0.62 * this.baseScale + 0.18) {
        onEatPellet(this, targetPellet, (f) => onLevelUp(f));
      }
    } else if (this.behavior === 'rest') {
      this.restTimer -= dt;
      desiredSpeed *= 0.22;
      if (this.restTimer <= 0 || this.isVeryHungry()) {
        this.behavior = 'wander';
        this.restCooldown = 8 + Math.random() * 14;
        this.wanderTarget = this._randomTankPoint(false, obstacles);
        this.wanderTimer = 2.0 + Math.random() * 2.5;
      }
    } else {
      this.restCooldown -= dt;
      this.wanderTimer -= dt;

      // Occasional calm bottom rest for non-hungry fish
      if (this.restCooldown <= 0 && this.fullness > 0.4 && Math.random() < 0.45) {
        this.behavior = 'rest';
        this.restTimer = 3.2 + Math.random() * 3.5;
        this.wanderTarget = this._randomTankPoint(true, obstacles);
      } else if (this.wanderTimer <= 0 || this.position.distanceTo(this.wanderTarget) < 0.95) {
        this.wanderTarget = this._randomTankPoint(false, obstacles);
        // Smaller fish change direction more frequently; large fish glide longer arcs
        this.wanderTimer = (2.2 + Math.random() * 2.8) / agility;
      }
    }

    // Smooth steering toward target
    _tmpToTarget.subVectors(targetPos, this.position);
    if (_tmpToTarget.lengthSq() > 0.0001) {
      _tmpToTarget.normalize().multiplyScalar(desiredSpeed);
    }

    // Partial same-species schooling (~70% of fish stay loosely grouped when wandering)
    if (!targetPellet && this.behavior === 'wander' && this.isSchooler && allFish && allFish.length > 1) {
      _tmpCohesion.set(0, 0, 0);
      _tmpSep.set(0, 0, 0);
      _tmpAlign.set(0, 0, 0);
      let mateCount = 0;

      for (const other of allFish) {
        if (other === this) continue;
        const distSq = this.position.distanceToSquared(other.position);
        if (distSq < 1.15 && distSq > 0.0001) {
          _tmpDiff.subVectors(this.position, other.position).normalize().divideScalar(Math.max(0.35, Math.sqrt(distSq)));
          _tmpSep.add(_tmpDiff);
        }
        if (other.speciesId === this.speciesId && other.isSchooler && distSq < 14.5) {
          _tmpCohesion.add(other.position);
          _tmpAlign.add(other.velocity);
          mateCount++;
        }
      }

      if (mateCount > 0) {
        _tmpCohesion.divideScalar(mateCount).sub(this.position);
        if (_tmpCohesion.lengthSq() > 0.001) {
          _tmpCohesion.normalize().multiplyScalar(desiredSpeed * 0.55);
          _tmpToTarget.lerp(_tmpCohesion, 0.28);
        }
        _tmpAlign.divideScalar(mateCount);
        if (_tmpAlign.lengthSq() > 0.001) {
          _tmpAlign.normalize().multiplyScalar(desiredSpeed);
          _tmpToTarget.lerp(_tmpAlign, 0.18);
        }
      }

      if (_tmpSep.lengthSq() > 0.0001) {
        _tmpToTarget.addScaledVector(_tmpSep, 1.35);
      }
    }

    // Smooth 3D obstacle avoidance (driftwood, rocks, filter, chest, heater)
    const fishR = Math.max(0.45, this.baseScale * 0.72);
    const maxX = TANK_BOUNDS.halfW - 0.75;
    const maxZ = TANK_BOUNDS.halfD - 0.75;
    if (obstacles && obstacles.length > 0) {
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        if (this.position.y >= obs.yMax + fishR + 0.35) continue;
        const ox = this.position.x - obs.x;
        const oz = this.position.z - obs.z;
        const hDist = Math.hypot(ox, oz);
        const safeR = obs.r + fishR + 0.85;
        if (hDist < safeR && hDist > 0.0001) {
          const strength = (safeR - hDist) / safeR;
          const nx = ox / hDist;
          const nz = oz / hDist;
          const tx = -nz;
          const tz = nx;
          const side = tx * _tmpToTarget.x + tz * _tmpToTarget.z >= 0 ? 1 : -1;
          const push = desiredSpeed * strength * 1.85;
          _tmpToTarget.x += (nx * 1.15 + tx * side * 1.25) * push;
          _tmpToTarget.z += (nz * 1.15 + tz * side * 1.25) * push;
          _tmpToTarget.y += desiredSpeed * strength * 0.55;

          // If obstacle is near back/side glass, bias outward push into open front-center water
          if (obs.z - obs.r < -maxZ + 0.6 || Math.abs(obs.x) + obs.r > maxX - 0.6) {
            _tmpToTarget.z += desiredSpeed * strength * 1.45;
            _tmpToTarget.x += -Math.sign(obs.x || 1) * desiredSpeed * strength * 0.95;
          }
        }
      }
    }

    const baseSteer = targetPellet ? 5.2 : 2.0 * agility;
    this.velocity.lerp(_tmpToTarget, Math.min(1, dt * baseSteer));
    this.position.addScaledVector(this.velocity, dt);
    this.pushOutOfObstacles(obstacles);

    // Anti-stuck guard: if a wandering/chasing fish barely moves over 1.2s, steer to open water
    if (this.behavior !== 'rest') {
      this._stuckTimer += dt;
      if (this._stuckTimer >= 1.2) {
        const moved = this.position.distanceTo(this._lastProgressPos);
        this._lastProgressPos.copy(this.position);
        this._stuckTimer = 0;
        if (moved < 0.22) {
          this.wanderTarget.set(
            (Math.random() - 0.5) * 7.0,
            TANK_BOUNDS.sandY + 2.6 + Math.random() * (TANK_BOUNDS.waterTopY - TANK_BOUNDS.sandY - 3.5),
            -0.4 + Math.random() * 2.6
          );
          _tmpToTarget.subVectors(this.wanderTarget, this.position).normalize().multiplyScalar(desiredSpeed);
          this.velocity.copy(_tmpToTarget);
        }
      }
    } else {
      this._stuckTimer = 0;
      this._lastProgressPos.copy(this.position);
    }

    // Keep safely inside aquarium glass bounds
    const minY = TANK_BOUNDS.sandY + 0.55;
    const maxY = TANK_BOUNDS.waterTopY - 0.5;

    if (this.position.x > maxX) { this.position.x = maxX; this.velocity.x *= -0.7; }
    if (this.position.x < -maxX) { this.position.x = -maxX; this.velocity.x *= -0.7; }
    if (this.position.z > maxZ) { this.position.z = maxZ; this.velocity.z *= -0.7; }
    if (this.position.z < -maxZ) { this.position.z = -maxZ; this.velocity.z *= -0.7; }
    if (this.position.y > maxY) { this.position.y = maxY; this.velocity.y *= -0.6; }
    if (this.position.y < minY) { this.position.y = minY; this.velocity.y *= -0.6; }

    // Orient fish smoothly along velocity (+Z forward), slower turn rate for big fish
    if (this.velocity.lengthSq() > 0.001) {
      _tmpLookTarget.copy(this.position).add(this.velocity);
      _tmpDummy.position.copy(this.position);
      _tmpDummy.lookAt(_tmpLookTarget);
      const turnRate = targetPellet ? 7.5 : 5.2 * agility;
      this.group.quaternion.slerp(_tmpDummy.quaternion, Math.min(1, dt * turnRate));
    }

    // 2-segment smooth articulated tail wave & fin flutter (or 3D Betta silk veil + Puffer Mode B spring)
    const speedNorm = this.velocity.length();
    const wagFreqMult = this.species.wagFreqMult || 1.0;
    const wagAmpMult = this.species.wagAmpMult || 1.0;
    const wagFreq = (5.8 + speedNorm * 2.3) * wagFreqMult + (this.wiggleTimer > 0 ? 13 : 0);
    const wagAmp = (0.26 * wagAmpMult) + (this.wiggleTimer > 0 ? 0.3 : 0);
    const wagPhase = elapsed * wagFreq + this.swimPhase;

    if (this._bettaVeils) {
      const veilClock = elapsed * (0.95 + speedNorm * 0.14) + this.swimPhase;
      for (let i = 0; i < this._bettaVeils.length; i++) {
        this._bettaVeils[i].update(veilClock);
      }
    } else if (this._puffer) {
      const p = this._puffer;
      if (p.state === 'inflated') {
        p.timer -= dt;
        if (p.timer <= 0) {
          p.target = 1.0;
          p.state = 'cooldown';
          p.timer = 20.0;
          if (onPufferDeflate) onPufferDeflate(this);
        }
      } else if (p.state === 'cooldown') {
        p.timer -= dt;
        if (p.timer <= 0) {
          p.state = 'idle';
          p.timer = 0;
        }
      }

      // Snappy elastic puff spring (zero allocations)
      p.v += (p.target - p.s) * 105 * dt;
      p.v *= Math.exp(-7.2 * dt);
      p.s += p.v * dt;
      const s = Math.max(0.65, p.s);
      p.inflateGroup.scale.set(s, s * 1.04, s * 0.96);

      const k = Math.min(1, Math.max(0, (s - 1.0) / 1.65));
      p.spikeGroup.scale.setScalar(0.001 + k * 1.12);
      if (this.hitbox) {
        this.hitbox.scale.setScalar(1 + k * 0.6);
      }

      for (let i = 0; i < p.eyeConfigs.length; i++) {
        const ec = p.eyeConfigs[i];
        ec.eye.scale.setScalar(1.08 + k * 0.36);
        ec.eyelid.scale.y = Math.max(0.02, 0.88 * (1 - k));
        ec.pupilGrp.scale.setScalar(1 - k * 0.24);
        ec.brow.scale.setScalar(0.001 + k * 1.15);
      }
      for (let i = 0; i < p.blushCheeks.length; i++) {
        p.blushCheeks[i].scale.set(0.7 + k * 0.45, 0.52 + k * 0.35, 0.72);
      }

      p.upperLip.position.y = 0.042 + k * 0.045;
      p.lowerLip.position.y = -0.045 - k * 0.068;
      p.cavity.scale.set(1.0 + k * 0.25, 0.65 + k * 0.75, 0.45);
      p.leftTooth.position.y = 0.008 + k * 0.036;
      p.rightTooth.position.y = 0.008 + k * 0.036;
      p.mouthGroup.scale.setScalar(1.0 + k * 0.28);

      const isPuffed = p.target > 1.5;
      p.inflateGroup.rotation.z = isPuffed ? Math.sin(elapsed * 3.4 + this.swimPhase) * 0.075 : 0;
      if (p.shakeTimer > 0) {
        p.shakeTimer = Math.max(0, p.shakeTimer - dt);
        p.inflateGroup.rotation.y = Math.sin(p.shakeTimer * 48) * 0.22;
      } else {
        p.inflateGroup.rotation.y = 0;
      }

      this.tailPivot.rotation.y = Math.sin(elapsed * (isPuffed ? 12 : 7.5) + this.swimPhase) * 0.32;
    } else {
      this.tailPivot.rotation.y = Math.sin(wagPhase) * (wagAmp * 0.72);
      this.caudalPivot.rotation.y = Math.sin(wagPhase - 0.82) * (wagAmp * 0.92);
    }

    const finFreq = this._puffer && this._puffer.target > 1.5 ? 15 : 4.8 * wagFreqMult;
    const finAmp = this._puffer && this._puffer.target > 1.5 ? 0.38 : 0.28;
    this.leftFinPivot.rotation.y = Math.sin(elapsed * finFreq + this.swimPhase) * finAmp;
    this.rightFinPivot.rotation.y = -Math.sin(elapsed * finFreq + this.swimPhase) * finAmp;

    // Selection ring pulse
    if (this.selected && this.selectionRing) {
      this.selectionRing.rotation.z = elapsed * 1.4;
      const ringPulse = 1 + Math.sin(elapsed * 4.5) * 0.06;
      this.selectionRing.scale.setScalar(ringPulse);
    }

    // Chomp / cute mouth pulse
    if (this.chompTimer > 0) {
      this.chompTimer = Math.max(0, this.chompTimer - dt);
      const pulse = 1 + Math.sin(this.chompTimer * 22) * 0.14;
      this.group.scale.set(this.baseScale * pulse, this.baseScale * pulse, this.baseScale * (2 - pulse));
      if (this.mouthMesh) {
        const mScale = 1 + Math.sin(this.chompTimer * 25) * 0.45;
        this.mouthMesh.scale.set(mScale, mScale * 0.92, mScale);
      }
    } else {
      if (this.wiggleTimer > 0) {
        this.wiggleTimer = Math.max(0, this.wiggleTimer - dt);
      }
      this.group.scale.setScalar(this.baseScale);
      if (this.mouthMesh) {
        this.mouthMesh.scale.set(1, 0.92, 1);
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const mat of this._ownedMaterials) {
      mat.dispose();
    }
    this._ownedMaterials.length = 0;
    for (const geo of this._ownedGeometries) {
      geo.dispose();
    }
    this._ownedGeometries.length = 0;
    if (this._puffer && this._puffer.spikesMesh) {
      this._puffer.spikesMesh.dispose();
    }
  }
}
