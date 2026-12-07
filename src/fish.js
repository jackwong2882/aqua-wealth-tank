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

// Lazily populated per-species geometry/texture/material caches (max 6 species)
const SPECIES_BODY_GEOS = new Map();
const SPECIES_FIN_GEOS = new Map();
const SPECIES_TEXTURES = new Map();
const SPECIES_SHARED_MATS = new Map();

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
      return { len: 0.72, h: 0.34, w: 0.24, snoutCurve: 0.88, bellyBoost: 1.12, tailPinch: 0.28 };
    case 'tetra':
      return { len: 0.68, h: 0.31, w: 0.21, snoutCurve: 0.8, bellyBoost: 1.04, tailPinch: 0.25 };
    case 'clownfish':
      return { len: 0.76, h: 0.42, w: 0.28, snoutCurve: 0.92, bellyBoost: 1.1, tailPinch: 0.34 };
    case 'angelfish':
      return { len: 0.72, h: 0.62, w: 0.19, snoutCurve: 0.74, bellyBoost: 1.0, tailPinch: 0.26 };
    case 'discus':
      return { len: 0.74, h: 0.64, w: 0.21, snoutCurve: 0.9, bellyBoost: 1.08, tailPinch: 0.28 };
    case 'arowana':
      return { len: 1.18, h: 0.34, w: 0.24, snoutCurve: 0.78, bellyBoost: 0.96, tailPinch: 0.28 };
    default:
      return { len: 0.76, h: 0.4, w: 0.26, snoutCurve: 0.88, bellyBoost: 1.05, tailPinch: 0.3 };
  }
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
  const chubbyMult = 1.07; // A+B hybrid: sleek silhouette + cute cozy fullness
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
  }
}

function getSpeciesTextures(speciesId) {
  if (SPECIES_TEXTURES.has(speciesId)) return SPECIES_TEXTURES.get(speciesId);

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
  const pectoral = createPlanarFinGeometry(pecPts, 0.37, 0.37);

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
  const irisColor = new THREE.Color(sp.finColor).lerp(new THREE.Color(0x2d6bff), 0.35);
  const irisMat = new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.25 });

  const bundle = { finMat, irisMat };
  SPECIES_SHARED_MATS.set(speciesId, bundle);
  return bundle;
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
      bumpScale: 0.0085,
      roughness: 0.32,
      metalness: 0.13,
    });
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ef8ff,
      transparent: true,
      opacity: 0.88,
    });
    this._ownedMaterials.push(this.bodyMat, this.ringMat);

    const body = new THREE.Mesh(bodyGeo, this.bodyMat);
    body.castShadow = true;
    this.group.add(body);

    // Option B luminous rim-outline shell so fish pop cleanly against daylight water
    const rimMesh = new THREE.Mesh(bodyGeo, SHARED_MATS.rimShell);
    rimMesh.scale.set(1.045, 1.038, 1.028);
    this.group.add(rimMesh);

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
    this.group.add(dorsalMesh);

    // Anal / ventral fin
    const analMesh = new THREE.Mesh(finGeos.anal, finMat);
    analMesh.position.set(0, -prof.h * 0.76, spId === 'arowana' ? -0.12 : -0.1);
    this.group.add(analMesh);

    // 2-segment articulated tail pivot at back (-Z is tail, +Z is head forward)
    const tailAttachZ = -prof.len * 0.92;
    this._tailWorldLocalZ = tailAttachZ;
    this.tailPivot.position.set(0, 0, tailAttachZ);
    this.caudalPivot.position.set(0, 0, -0.05);
    this.tailPivot.add(this.caudalPivot);

    const tailMesh = new THREE.Mesh(finGeos.tail, finMat);
    this.caudalPivot.add(tailMesh);
    this.group.add(this.tailPivot);

    // Pectoral fins angled outward (+/-X)
    const pecX = prof.w * 0.9;
    const pecZ = prof.len * 0.32;
    const pecY = -prof.h * 0.16;

    this.leftFinPivot.position.set(-pecX, pecY, pecZ);
    const lFin = new THREE.Mesh(finGeos.pectoral, finMat);
    lFin.rotation.y = 0.52;
    lFin.rotation.x = 0.14;
    this.leftFinPivot.add(lFin);
    this.group.add(this.leftFinPivot);

    this.rightFinPivot.position.set(pecX, pecY, pecZ);
    const rFin = new THREE.Mesh(finGeos.pectoral, finMat);
    rFin.rotation.y = -0.52;
    rFin.rotation.x = 0.14;
    this.rightFinPivot.add(rFin);
    this.group.add(this.rightFinPivot);

    // Cute & slightly goofy expressive eyes + blush cheeks on +Z head
    const eyeZ = prof.len * 0.56;
    const eyeY = prof.h * 0.24;
    const eyeX = prof.w * (spId === 'angelfish' || spId === 'discus' ? 0.82 : 0.72);
    const eyeScale = 1.06;

    [-eyeX, eyeX].forEach((ex, idx) => {
      const sign = ex < 0 ? -1 : 1;

      const sclera = new THREE.Mesh(SHARED_GEOS.sclera, SHARED_MATS.eyeSclera);
      sclera.scale.set(0.82 * eyeScale, eyeScale, eyeScale);
      sclera.position.set(ex, eyeY, eyeZ);
      this.group.add(sclera);

      const iris = new THREE.Mesh(SHARED_GEOS.iris, irisMat);
      iris.scale.set(0.75 * eyeScale, eyeScale, eyeScale);
      iris.position.set(ex + sign * 0.032 * eyeScale, eyeY, eyeZ + 0.036);
      this.group.add(iris);

      // Slight cute goofy asymmetrical pupil placement
      const pupil = new THREE.Mesh(SHARED_GEOS.pupil, SHARED_MATS.eyePupil);
      pupil.scale.set(0.78 * eyeScale, eyeScale, eyeScale);
      pupil.position.set(
        ex + sign * 0.052 * eyeScale,
        eyeY + (idx === 0 ? 0.009 : -0.006),
        eyeZ + 0.058
      );
      this.group.add(pupil);

      const sp1 = new THREE.Mesh(SHARED_GEOS.sparkleLg, SHARED_MATS.eyeSclera);
      sp1.position.set(ex + sign * 0.08 * eyeScale, eyeY + 0.038 * eyeScale, eyeZ + 0.09);
      this.group.add(sp1);

      const sp2 = new THREE.Mesh(SHARED_GEOS.sparkleSm, SHARED_MATS.eyeSclera);
      sp2.position.set(ex + sign * 0.068 * eyeScale, eyeY - 0.028 * eyeScale, eyeZ + 0.095);
      this.group.add(sp2);

      const cheek = new THREE.Mesh(SHARED_GEOS.cheek, SHARED_MATS.cheek);
      cheek.scale.set(0.65, 0.48, 0.72);
      cheek.position.set(ex + sign * 0.038, eyeY - 0.145, eyeZ - 0.03);
      this.group.add(cheek);
    });

    // Cute rounded pouty mouth at +Z tip
    this.mouthMesh = new THREE.Mesh(SHARED_GEOS.mouth, SHARED_MATS.mouth);
    this.mouthMesh.position.set(0, -prof.h * 0.12, prof.len * 0.96);
    this.mouthMesh.scale.set(1, 0.92, 1);
    this.group.add(this.mouthMesh);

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

    // Click hitbox for inspecting & selling fish
    this.hitbox = new THREE.Mesh(SHARED_GEOS.hitbox, SHARED_MATS.hitbox);
    this.hitbox.userData.fishRef = this;
    this.group.add(this.hitbox);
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

  _randomTankPoint(nearBottom = false) {
    const padX = 1.15;
    const padZ = 1.05;
    const y = nearBottom
      ? TANK_BOUNDS.sandY + 0.58 + Math.random() * 0.55
      : TANK_BOUNDS.sandY + 0.9 + Math.random() * (TANK_BOUNDS.waterTopY - TANK_BOUNDS.sandY - 1.6);
    return new THREE.Vector3(
      (Math.random() - 0.5) * (TANK_BOUNDS.width - padX * 2),
      y,
      (Math.random() - 0.5) * (TANK_BOUNDS.depth - padZ * 2)
    );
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

  update(dt, elapsed, { pellets, allFish, digestionSpeed, heaterTier, onEatPellet, onPooMoney, onLevelUp }) {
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
        this.wanderTarget = this._randomTankPoint(false);
        this.wanderTimer = 2.0 + Math.random() * 2.5;
      }
    } else {
      this.restCooldown -= dt;
      this.wanderTimer -= dt;

      // Occasional calm bottom rest for non-hungry fish
      if (this.restCooldown <= 0 && this.fullness > 0.4 && Math.random() < 0.45) {
        this.behavior = 'rest';
        this.restTimer = 3.2 + Math.random() * 3.5;
        this.wanderTarget = this._randomTankPoint(true);
      } else if (this.wanderTimer <= 0 || this.position.distanceTo(this.wanderTarget) < 0.95) {
        this.wanderTarget = this._randomTankPoint(false);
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

    const baseSteer = targetPellet ? 5.2 : 2.0 * agility;
    this.velocity.lerp(_tmpToTarget, Math.min(1, dt * baseSteer));
    this.position.addScaledVector(this.velocity, dt);

    // Keep safely inside aquarium glass bounds
    const maxX = TANK_BOUNDS.halfW - 0.75;
    const maxZ = TANK_BOUNDS.halfD - 0.75;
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

    // 2-segment smooth articulated tail wave & fin flutter scaled by fish size
    const speedNorm = this.velocity.length();
    const wagFreqMult = this.species.wagFreqMult || 1.0;
    const wagAmpMult = this.species.wagAmpMult || 1.0;
    const wagFreq = (5.8 + speedNorm * 2.3) * wagFreqMult + (this.wiggleTimer > 0 ? 13 : 0);
    const wagAmp = (0.26 * wagAmpMult) + (this.wiggleTimer > 0 ? 0.3 : 0);
    const wagPhase = elapsed * wagFreq + this.swimPhase;
    this.tailPivot.rotation.y = Math.sin(wagPhase) * (wagAmp * 0.72);
    this.caudalPivot.rotation.y = Math.sin(wagPhase - 0.82) * (wagAmp * 0.92);

    const finFreq = 4.8 * wagFreqMult;
    this.leftFinPivot.rotation.y = Math.sin(elapsed * finFreq + this.swimPhase) * 0.28;
    this.rightFinPivot.rotation.y = -Math.sin(elapsed * finFreq + this.swimPhase) * 0.28;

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
  }
}
