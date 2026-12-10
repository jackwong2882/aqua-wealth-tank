import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TANK_BOUNDS } from './state.js';

function createVallisneriaTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 512);

  // Tapered ribbon leaf silhouette
  ctx.beginPath();
  ctx.moveTo(64, 8);
  ctx.bezierCurveTo(98, 120, 108, 320, 92, 512);
  ctx.lineTo(36, 512);
  ctx.bezierCurveTo(20, 320, 30, 120, 64, 8);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 512, 0, 8);
  grad.addColorStop(0, '#135c32');
  grad.addColorStop(0.45, '#24944b');
  grad.addColorStop(0.85, '#47c768');
  grad.addColorStop(1, '#7ce883');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Longitudinal veins & subtle central rib
  ctx.strokeStyle = 'rgba(195, 255, 175, 0.28)';
  ctx.lineWidth = 2;
  for (let vx = 36; vx <= 92; vx += 14) {
    ctx.beginPath();
    ctx.moveTo(64 + (vx - 64) * 0.25, 18);
    ctx.quadraticCurveTo(vx, 260, vx, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(215, 255, 180, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.lineTo(64, 512);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBroadLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 384);

  // Pointed oval Amazon Sword / Anubias blade + short petiole stem
  ctx.beginPath();
  ctx.moveTo(128, 14);
  ctx.bezierCurveTo(212, 84, 224, 240, 146, 326);
  ctx.lineTo(136, 384);
  ctx.lineTo(120, 384);
  ctx.lineTo(110, 326);
  ctx.bezierCurveTo(32, 240, 44, 84, 128, 14);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 384, 0, 14);
  grad.addColorStop(0, '#13542d');
  grad.addColorStop(0.35, '#1e7d3f');
  grad.addColorStop(0.75, '#34ad56');
  grad.addColorStop(1, '#68d975');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Central midrib
  ctx.strokeStyle = 'rgba(196, 252, 162, 0.58)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(128, 384);
  ctx.stroke();

  // Feathered lateral veins
  ctx.strokeStyle = 'rgba(176, 248, 150, 0.34)';
  ctx.lineWidth = 2.4;
  for (let y = 76; y <= 290; y += 34) {
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(80, y - 16, 46, y - 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(176, y - 16, 210, y - 34);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRotalaStemTexture() {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 192, 512);

  // Central stem
  ctx.strokeStyle = '#3c8f47';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(96, 24);
  ctx.lineTo(96, 512);
  ctx.stroke();

  // Paired whorled leaves along stem (emerald base -> warm rosy-lime tips)
  for (let y = 44; y < 485; y += 34) {
    const t = 1 - y / 512;
    const span = 38 + Math.sin(t * Math.PI) * 36;
    const leafCol = t > 0.72 ? '#7ee673' : t > 0.4 ? '#39b85c' : '#1f8a45';
    const edgeCol = t > 0.78 ? '#e68c6e' : '#a2f58c';

    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(96, y);
      ctx.rotate(dir * 0.42);
      ctx.beginPath();
      ctx.ellipse(dir * span * 0.55, 0, span * 0.52, 11, 0, 0, Math.PI * 2);
      const lg = ctx.createLinearGradient(0, 0, dir * span, 0);
      lg.addColorStop(0, leafCol);
      lg.addColorStop(1, edgeCol);
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMossRockTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c6a75';
  ctx.fillRect(0, 0, 256, 256);

  // Mineral strata & moss patches
  for (let i = 0; i < 160; i++) {
    const x = (Math.sin(i * 12.7) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 9.3) * 0.5 + 0.5) * 256;
    const r = 6 + (i % 7) * 4;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(62, 138, 65, 0.45)' : i % 2 === 0 ? 'rgba(42, 52, 60, 0.35)' : 'rgba(130, 145, 155, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurvedBladeGeometry(width, height, segsY = 7, arch = 0.22, cup = 0.04) {
  const geo = new THREE.PlaneGeometry(width, height, 2, segsY);
  // Shift base to y = 0 so root stays anchored in sand
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / height;
    const zCurve = Math.sin(t * Math.PI * 0.85) * arch + (Math.abs(x) / (width * 0.5 + 1e-4)) * cup;
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

function createGrassTuftGeometry() {
  // 3 crossed curved blades merged into one tiny tuft for single-draw-call InstancedMesh carpet
  const blade = createCurvedBladeGeometry(0.16, 0.48, 4, 0.09, 0.015);
  const posAttr = blade.attributes.position;
  const uvAttr = blade.attributes.uv;
  const idxAttr = blade.index;

  const angles = [0, 2.094, 4.188];
  const vCount = posAttr.count;
  const iCount = idxAttr.count;
  const outPos = new Float32Array(vCount * 3 * 3);
  const outUv = new Float32Array(vCount * 2 * 3);
  const outIdx = new Uint16Array(iCount * 3);

  const v = new THREE.Vector3();
  const rotY = new THREE.Matrix4();
  for (let b = 0; b < 3; b++) {
    rotY.makeRotationY(angles[b]);
    const vOff = b * vCount;
    for (let i = 0; i < vCount; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(rotY);
      outPos[(vOff + i) * 3] = v.x;
      outPos[(vOff + i) * 3 + 1] = v.y;
      outPos[(vOff + i) * 3 + 2] = v.z;
      outUv[(vOff + i) * 2] = uvAttr.getX(i);
      outUv[(vOff + i) * 2 + 1] = uvAttr.getY(i);
    }
    const iOff = b * iCount;
    for (let k = 0; k < iCount; k++) {
      outIdx[iOff + k] = idxAttr.getX(k) + vOff;
    }
  }
  blade.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  merged.setIndex(new THREE.BufferAttribute(outIdx, 1));
  merged.computeVertexNormals();
  return merged;
}

/**
 * Strips the outer square glass tray / sand slab from Tripo's generated aquascape mesh
 * so only the organic driftwood, mossy Seiryu rocks, and foliage remain.
 */
function stripTripoBoxTray(geom) {
  geom.computeBoundingBox();
  const box = geom.boundingBox;
  const minY = box.min.y;
  const spanY = Math.max(0.001, box.max.y - minY);
  const midX = (box.min.x + box.max.x) * 0.5;
  const midZ = (box.min.z + box.max.z) * 0.5;
  const halfX = Math.max(0.001, (box.max.x - box.min.x) * 0.5);
  const halfZ = Math.max(0.001, (box.max.z - box.min.z) * 0.5);

  if (!geom.index) return;
  const pos = geom.attributes.position;
  const idx = geom.index.array;
  const kept = [];

  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    const b = idx[i + 1];
    const c = idx[i + 2];
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;

    const normX = Math.abs(cx - midX) / halfX;
    const normZ = Math.abs(cz - midZ) / halfZ;
    const normY = (cy - minY) / spanY;

    const isOuterWall = (normX > 0.84 || normZ > 0.84) && normY < 0.34;
    const isBottomSlab = normY < 0.055;
    if (!isOuterWall && !isBottomSlab) {
      kept.push(a, b, c);
    }
  }

  if (kept.length > 300) {
    geom.setIndex(kept);
    geom.computeBoundingBox();
    geom.computeVertexNormals();
  }
}

export class NaturalAquascape {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.group = new THREE.Group();
    this.parentGroup.add(this.group);

    this.graphicsQuality = 'high';
    this.reefTier = 0;
    this.uniforms = {
      uTime: { value: 0 },
      uSwayScale: { value: 1.0 },
    };

    this._textures = [];
    this._materials = [];
    this._geometries = [];
    this._driftwoodMesh = null;

    this._valMesh = null;
    this._valBaseCount = 0;
    this._valTotalCount = 0;

    this._swordMesh = null;
    this._swordBaseCount = 0;
    this._swordTotalCount = 0;

    this._rotalaMesh = null;
    this._rotalaCounts = [0, 0, 0, 0];

    this._mossMesh = null;
    this._mossBaseCount = 0;
    this._mossTotalCount = 0;

    this._extraRocks = [];
    this._swimObstacles = [
      { x: -1.65, z: -1.85, r: 1.85, yMax: TANK_BOUNDS.sandY + 1.65 },
      { x: -1.65, z: -1.85, r: 1.15, yMax: TANK_BOUNDS.sandY + 3.25 },
    ];

    this._buildTexturesAndMaterials();
    this._buildMossyStones();
    this._buildInstancedPlants();
    this._loadDriftwoodCenterpiece();
  }

  getBaseObstacles() {
    return [
      { x: -1.65, z: -1.85, r: 1.30 }, // Driftwood & Seiryu centerpiece
      { x: -4.9, z: -2.4, r: 0.65 },   // Left back stone/plant cluster
      { x: 4.8, z: -2.3, r: 0.65 },    // Right back stone/plant cluster
      { x: -3.4, z: 1.65, r: 0.45 },   // Front-left mossy stone
    ];
  }

  getSwimObstacles() {
    return this._swimObstacles;
  }

  _makeSwayMaterial(tex, swayAmp = 0.14) {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.52,
      metalness: 0.02,
      envMapIntensity: 0.55,
    });
    const uniforms = this.uniforms;
    mat.customProgramCacheKey = () => `aquascape-sway-${swayAmp.toFixed(2)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uSwayScale = uniforms.uSwayScale;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform float uSwayScale;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
float swayFlex = uv.y * uv.y;
#ifdef USE_INSTANCING
  float swayPhase = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3;
#else
  float swayPhase = position.x * 1.3;
#endif
float wave = sin(uTime * 1.55 + swayPhase + uv.y * 2.1) * ${swayAmp.toFixed(3)}
           + cos(uTime * 2.35 + swayPhase * 0.7) * ${(swayAmp * 0.35).toFixed(3)};
transformed.x += wave * swayFlex * uSwayScale;
transformed.z += cos(uTime * 1.2 + swayPhase) * ${(swayAmp * 0.45).toFixed(3)} * swayFlex * uSwayScale;`
        );
    };
    this._materials.push(mat);
    return mat;
  }

  _buildTexturesAndMaterials() {
    const valTex = createVallisneriaTexture();
    const broadTex = createBroadLeafTexture();
    const rotalaTex = createRotalaStemTexture();
    const rockTex = createMossRockTexture();
    this._textures.push(valTex, broadTex, rotalaTex, rockTex);

    this._valMat = this._makeSwayMaterial(valTex, 0.16);
    this._broadMat = this._makeSwayMaterial(broadTex, 0.085);
    this._rotalaMat = this._makeSwayMaterial(rotalaTex, 0.13);
    this._mossMat = this._makeSwayMaterial(valTex, 0.045);

    this._rockMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.45,
    });
    this._materials.push(this._rockMat);
  }

  _buildMossyStones() {
    const { sandY } = TANK_BOUNDS;
    const baseStoneGeo = new THREE.DodecahedronGeometry(0.45, 1);
    const pos = baseStoneGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 1 + Math.sin(x * 5.2 + z * 3.8) * 0.14 + Math.cos(y * 6.4) * 0.1;
      pos.setXYZ(i, x * n, y * n * 0.68, z * n);
    }
    baseStoneGeo.computeVertexNormals();
    this._geometries.push(baseStoneGeo);

    const stones = [
      { x: -4.9, z: -2.4, sx: 1.45, sy: 1.15, sz: 1.15, ry: 0.4, extra: false },
      { x: -4.1, z: -2.0, sx: 0.95, sy: 0.78, sz: 0.85, ry: 1.3, extra: false },
      { x: 4.8, z: -2.3, sx: 1.35, sy: 1.08, sz: 1.1, ry: 2.1, extra: false },
      { x: -3.4, z: 1.65, sx: 0.95, sy: 0.68, sz: 0.88, ry: 0.8, extra: false },
      { x: -0.25, z: -2.25, sx: 1.05, sy: 0.82, sz: 0.9, ry: 1.7, extra: false },
      { x: 1.35, z: -2.75, sx: 1.2, sy: 0.92, sz: 0.95, ry: 0.5, extra: true },
      { x: -5.3, z: 0.6, sx: 0.88, sy: 0.68, sz: 0.82, ry: 2.6, extra: true },
    ];

    for (const s of stones) {
      const m = new THREE.Mesh(baseStoneGeo, this._rockMat);
      m.position.set(s.x, sandY + 0.14 * s.sy, s.z);
      m.scale.set(s.sx, s.sy, s.sz);
      m.rotation.y = s.ry;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      if (s.extra) {
        m.visible = false;
        this._extraRocks.push(m);
      }
    }
  }

  _buildInstancedPlants() {
    const { sandY } = TANK_BOUNDS;
    const dummy = new THREE.Object3D();

    // 1. Tall Vallisneria ribbon-grass clusters (left & right framing corners + Tier 1-3 curtains)
    const valGeo = createCurvedBladeGeometry(0.32, 2.35, 8, 0.26, 0.035);
    this._geometries.push(valGeo);
    const valClusters = [
      // Base clusters (always present)
      { x: -5.3, z: -2.5, count: 10, hMin: 0.72, hMax: 1.25, base: true },
      { x: -4.4, z: -2.7, count: 8, hMin: 0.65, hMax: 1.1, base: true },
      { x: 4.9, z: -2.5, count: 10, hMin: 0.75, hMax: 1.28, base: true },
      // Tier 1-3 expansion clusters
      { x: 5.5, z: -1.6, count: 8, hMin: 0.7, hMax: 1.15, base: false },
      { x: -5.5, z: 0.5, count: 8, hMin: 0.62, hMax: 1.05, base: false },
      { x: 2.2, z: -2.9, count: 9, hMin: 0.85, hMax: 1.35, base: false },
    ];
    const valTransforms = [];
    let valBaseCount = 0;
    for (const cl of valClusters) {
      for (let i = 0; i < cl.count; i++) {
        const angle = (i / cl.count) * Math.PI * 2 + cl.x;
        const rad = 0.08 + ((i * 37) % 10) * 0.042;
        dummy.position.set(cl.x + Math.cos(angle) * rad, sandY - 0.02, cl.z + Math.sin(angle) * rad);
        dummy.rotation.set(
          (Math.sin(i * 2.1) * 0.12),
          angle + i * 0.7,
          (Math.cos(i * 1.7) * 0.12)
        );
        const sy = cl.hMin + ((i * 19) % 10) * 0.1 * (cl.hMax - cl.hMin);
        dummy.scale.set(0.85 + (i % 3) * 0.14, sy, 1);
        dummy.updateMatrix();
        valTransforms.push(dummy.matrix.clone());
        if (cl.base) valBaseCount++;
      }
    }
    this._valBaseCount = valBaseCount;
    this._valTotalCount = valTransforms.length;
    this._valMesh = new THREE.InstancedMesh(valGeo, this._valMat, valTransforms.length);
    valTransforms.forEach((mat, i) => this._valMesh.setMatrixAt(i, mat));
    this._valMesh.count = valBaseCount;
    this._valMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this._valMesh);

    // 2. Amazon Sword & Anubias Broad-Leaf Rosettes around driftwood & stones
    const broadGeo = createCurvedBladeGeometry(0.56, 1.18, 6, 0.22, 0.04);
    this._geometries.push(broadGeo);
    const swordClusters = [
      { x: -2.6, z: -1.35, count: 7, s: 0.95, base: true },
      { x: -0.75, z: -1.45, count: 6, s: 0.85, base: true },
      { x: 4.35, z: -1.9, count: 6, s: 0.9, base: true },
      { x: -4.2, z: -1.65, count: 7, s: 1.05, base: false },
      { x: 1.4, z: -2.4, count: 7, s: 1.0, base: false },
    ];
    const swordTransforms = [];
    let swordBaseCount = 0;
    for (const cl of swordClusters) {
      for (let i = 0; i < cl.count; i++) {
        const a = (i / cl.count) * Math.PI * 2 + cl.z;
        dummy.position.set(cl.x + Math.cos(a) * 0.12, sandY - 0.02, cl.z + Math.sin(a) * 0.12);
        dummy.rotation.set(0.28 + (i % 2) * 0.16, a, 0);
        const sc = cl.s * (0.78 + (i % 3) * 0.16);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        swordTransforms.push(dummy.matrix.clone());
        if (cl.base) swordBaseCount++;
      }
    }
    this._swordBaseCount = swordBaseCount;
    this._swordTotalCount = swordTransforms.length;
    this._swordMesh = new THREE.InstancedMesh(broadGeo, this._broadMat, swordTransforms.length);
    swordTransforms.forEach((mat, i) => this._swordMesh.setMatrixAt(i, mat));
    this._swordMesh.count = swordBaseCount;
    this._swordMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this._swordMesh);

    // 3. Rotala stem plants (Tier 1-3 lush mid-back accents)
    const rotalaGeo = createCurvedBladeGeometry(0.48, 2.05, 7, 0.16, 0.02);
    this._geometries.push(rotalaGeo);
    const rotalaSpots = [
      { x: -3.2, z: -2.8, tier: 1, count: 6 },
      { x: 3.7, z: -2.6, tier: 1, count: 6 },
      { x: -0.9, z: -2.95, tier: 2, count: 7 },
      { x: 5.2, z: -0.4, tier: 3, count: 7 },
    ];
    const rotalaTransforms = [];
    const tierCounts = [0, 0, 0, 0];
    for (const sp of rotalaSpots) {
      for (let i = 0; i < sp.count; i++) {
        const a = (i / sp.count) * Math.PI * 2;
        dummy.position.set(sp.x + Math.cos(a) * 0.22, sandY - 0.03, sp.z + Math.sin(a) * 0.22);
        dummy.rotation.set(0.06, a + i * 0.8, 0.04);
        const h = 0.78 + (i % 4) * 0.14;
        dummy.scale.set(0.9, h, 1);
        dummy.updateMatrix();
        rotalaTransforms.push({ mat: dummy.matrix.clone(), tier: sp.tier });
      }
    }
    rotalaTransforms.sort((a, b) => a.tier - b.tier);
    for (let t = 1; t <= 3; t++) {
      tierCounts[t] = rotalaTransforms.filter((x) => x.tier <= t).length;
    }
    this._rotalaCounts = tierCounts;
    this._rotalaMesh = new THREE.InstancedMesh(rotalaGeo, this._rotalaMat, rotalaTransforms.length);
    rotalaTransforms.forEach((item, i) => this._rotalaMesh.setMatrixAt(i, item.mat));
    this._rotalaMesh.count = 0;
    this._rotalaMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this._rotalaMesh);

    // 4. Foreground & Rock-base Carpet Moss / Micro-Sword Tufts (single draw call)
    const tuftGeo = createGrassTuftGeometry();
    this._geometries.push(tuftGeo);
    const mossSpots = [
      // Base foreground clusters around driftwood & rocks
      { x: -3.5, z: 1.4, r: 0.65, n: 12, base: true },
      { x: -2.4, z: -1.1, r: 0.75, n: 12, base: true },
      { x: -0.6, z: -1.35, r: 0.65, n: 10, base: true },
      { x: 4.5, z: -1.8, r: 0.75, n: 10, base: true },
      { x: -4.8, z: -1.8, r: 0.7, n: 10, base: true },
      // Tier 1-3 lush carpet expansion
      { x: -4.8, z: 1.9, r: 0.85, n: 14, base: false },
      { x: -1.2, z: 2.2, r: 0.9, n: 14, base: false },
      { x: 4.8, z: 1.5, r: 0.85, n: 14, base: false },
    ];
    const mossTransforms = [];
    let mossBaseCount = 0;
    for (const sp of mossSpots) {
      for (let i = 0; i < sp.n; i++) {
        const a = (i / sp.n) * Math.PI * 2 + sp.x * 1.3;
        const dist = ((i * 29) % 10) * 0.1 * sp.r;
        dummy.position.set(sp.x + Math.cos(a) * dist, sandY + 0.01, sp.z + Math.sin(a) * dist);
        dummy.rotation.set(0, a, 0);
        const s = 0.68 + ((i * 13) % 7) * 0.09;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mossTransforms.push(dummy.matrix.clone());
        if (sp.base) mossBaseCount++;
      }
    }
    this._mossBaseCount = mossBaseCount;
    this._mossTotalCount = mossTransforms.length;
    this._mossMesh = new THREE.InstancedMesh(tuftGeo, this._mossMat, mossTransforms.length);
    mossTransforms.forEach((mat, i) => this._mossMesh.setMatrixAt(i, mat));
    this._mossMesh.count = mossBaseCount;
    this._mossMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this._mossMesh);
  }

  _loadDriftwoodCenterpiece() {
    if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
      this._buildFallbackDriftwood();
      return;
    }

    const loader = new GLTFLoader();
    loader.load(
      './assets/models/aquascape_driftwood.glb',
      (gltf) => {
        let srcMesh = null;
        gltf.scene.traverse((obj) => {
          if (!srcMesh && obj.isMesh) srcMesh = obj;
        });
        if (!srcMesh) {
          this._buildFallbackDriftwood();
          return;
        }

        const geom = srcMesh.geometry.clone();
        stripTripoBoxTray(geom);
        geom.computeBoundingBox();

        const size = new THREE.Vector3();
        geom.boundingBox.getSize(size);
        const cx = (geom.boundingBox.min.x + geom.boundingBox.max.x) * 0.5;
        const cz = (geom.boundingBox.min.z + geom.boundingBox.max.z) * 0.5;
        geom.translate(-cx, -geom.boundingBox.min.y, -cz);

        const maxXZ = Math.max(size.x, size.z, 0.001);
        const scale = 3.7 / maxXZ;
        const worldR = maxXZ * scale * 0.42;
        const worldH = size.y * scale;
        this._swimObstacles[0].r = worldR;
        this._swimObstacles[0].yMax = TANK_BOUNDS.sandY + worldH * 0.52;
        this._swimObstacles[1].r = worldR * 0.62;
        this._swimObstacles[1].yMax = TANK_BOUNDS.sandY + worldH * 0.96;

        const mat = Array.isArray(srcMesh.material)
          ? srcMesh.material[0].clone()
          : srcMesh.material.clone();
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.82;

        const mesh = new THREE.Mesh(geom, mat);
        mesh.scale.setScalar(scale);
        mesh.position.set(-1.65, TANK_BOUNDS.sandY - 0.05, -1.85);
        mesh.rotation.y = 0.22;
        mesh.castShadow = this.graphicsQuality !== 'low';
        mesh.receiveShadow = true;

        this._driftwoodMesh = mesh;
        this.group.add(mesh);
      },
      undefined,
      () => {
        this._buildFallbackDriftwood();
      }
    );
  }

  _buildFallbackDriftwood() {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.82 });
    this._materials.push(woodMat);
    const root = new THREE.Group();
    root.position.set(-1.65, TANK_BOUNDS.sandY, -1.85);

    const mainBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.3, 10), woodMat);
    mainBranch.position.set(0, 0.9, 0);
    mainBranch.rotation.z = -0.58;
    root.add(mainBranch);

    const sideBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 1.5, 8), woodMat);
    sideBranch.position.set(-0.45, 0.65, 0.35);
    sideBranch.rotation.z = 0.45;
    sideBranch.rotation.x = 0.32;
    root.add(sideBranch);

    this._driftwoodMesh = root;
    this.group.add(root);
  }

  setReefTier(tier) {
    this.reefTier = Math.max(0, Math.min(3, Math.floor(Number(tier) || 0)));
    this._syncCounts();
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality === 'low' ? 'low' : 'high';
    this.uniforms.uSwayScale.value = this.graphicsQuality === 'low' ? 0.55 : 1.0;
    if (this._driftwoodMesh && this._driftwoodMesh.isMesh) {
      this._driftwoodMesh.castShadow = this.graphicsQuality !== 'low';
    }
    this._syncCounts();
  }

  _syncCounts() {
    const isLow = this.graphicsQuality === 'low';
    const hasReef = this.reefTier > 0;

    if (this._valMesh) {
      const target = hasReef ? this._valTotalCount : this._valBaseCount;
      this._valMesh.count = isLow ? Math.ceil(target * 0.65) : target;
      this._valMesh.instanceMatrix.needsUpdate = true;
    }
    if (this._swordMesh) {
      const target = hasReef ? this._swordTotalCount : this._swordBaseCount;
      this._swordMesh.count = isLow ? Math.ceil(target * 0.7) : target;
      this._swordMesh.instanceMatrix.needsUpdate = true;
    }
    if (this._rotalaMesh) {
      const target = this._rotalaCounts[this.reefTier] || 0;
      this._rotalaMesh.count = isLow ? Math.ceil(target * 0.65) : target;
      this._rotalaMesh.instanceMatrix.needsUpdate = true;
    }
    if (this._mossMesh) {
      const target = hasReef ? this._mossTotalCount : this._mossBaseCount;
      this._mossMesh.count = isLow ? Math.ceil(target * 0.5) : target;
      this._mossMesh.instanceMatrix.needsUpdate = true;
    }
    for (const r of this._extraRocks) {
      r.visible = hasReef;
    }
  }

  update(_dt, elapsed) {
    this.uniforms.uTime.value = elapsed;
  }

  dispose() {
    this._geometries.forEach((g) => g.dispose());
    this._textures.forEach((t) => t.dispose());
    this._materials.forEach((m) => m.dispose());
    if (this._driftwoodMesh?.geometry) {
      this._driftwoodMesh.geometry.dispose();
    }
    this.parentGroup.remove(this.group);
  }
}
