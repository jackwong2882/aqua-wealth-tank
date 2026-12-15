import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BONE_COUNT = 19;
const SHELVES = [
  { y: -2.35, minX: 8.15, maxX: 9.25, minZ: 1.85, maxZ: 2.75, launchUpX: 8.30, launchUpZ: 2.35, launchDownX: 8.40, launchDownZ: 2.35, landX: 8.35, landZ: 2.35 }, // 0: lounge
  { y: 0.85,  minX: 9.55, maxX: 10.45, minZ: 1.65, maxZ: 2.40, launchUpX: 10.20, launchUpZ: 2.10, launchDownX: 9.75, launchDownZ: 2.10, landX: 10.15, landZ: 2.10 }, // 1: mid
  { y: 4.14,  minX: 7.95, maxX: 8.85, minZ: 2.00, maxZ: 2.75, launchUpX: 8.35, launchUpZ: 2.45, launchDownX: 8.85, launchDownZ: 2.45, landX: 8.35, landZ: 2.45 }, // 2: top (flush with tank rim & unobstructed)
];
const LOUNGE_BEHAVIORS = ['walk', 'watch', 'watch', 'tap_glass', 'stretch', 'climb_mid', 'dip_paw'];

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerpVal(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

function applyLegStride(upper, lower, paw, phase, isFront, smooth) {
  const swing = Math.sin(phase);
  const lift = Math.max(0, Math.cos(phase));
  const tUp = swing * 0.38;
  const tLo = isFront
    ? -lift * 0.56 + Math.max(0, swing) * 0.14
    : -lift * 0.46 - Math.max(0, -swing) * 0.16;
  const tPw = isFront ? -lift * 0.22 : lift * 0.20;
  upper.rotation.z = lerpVal(upper.rotation.z, tUp, smooth);
  lower.rotation.z = lerpVal(lower.rotation.z, tLo, smooth);
  paw.rotation.z = lerpVal(paw.rotation.z, tPw, smooth);
}

function resetLegNeutral(upper, lower, paw, smooth) {
  upper.rotation.z = lerpVal(upper.rotation.z, 0, smooth);
  lower.rotation.z = lerpVal(lower.rotation.z, 0, smooth);
  paw.rotation.z = lerpVal(paw.rotation.z, 0, smooth);
}

export class RoomOrangeCat {
  constructor(parentGroup, { modelUrl = './assets/models/orange_cat.glb' } = {}) {
    this.parentGroup = parentGroup;
    this.modelUrl = modelUrl;
    this.root = new THREE.Group();
    this.root.position.set(8.65, SHELVES[0].y, 2.35);
    this.root.rotation.y = Math.PI * 0.85;
    this.root.visible = false;
    this.parentGroup.add(this.root);

    this.skinnedMesh = null;
    this.bones = null;
    this.loaded = false;
    this.loadFailed = false;
    this.graphicsQuality = 'high';
    this._lowAccumDt = 0;

    // Facial micro-animation uniforms (shared across material instances)
    this.uniforms = {
      uTime: { value: 0 },
      uBlink: { value: 0 },
      uEarL: { value: new THREE.Vector2(0, 0) },
      uEarR: { value: new THREE.Vector2(0, 0) },
      uWhiskerAmp: { value: 1.0 },
    };

    this._blinkTimer = 1.6;
    this._blinkPhase = 0;
    this._doubleBlinkQueued = false;
    this._earTimer = 2.0;
    this._earPhase = 0;
    this._earActive = false;
    this._earMode = 0;

    // Behavior state machine (zero teleporting, step-by-step shelf hopping)
    this.level = 0; // 0: lounge, 1: mid, 2: top
    this.state = 'watch';
    this._pendingState = 'watch';
    this._hopQueue = [];
    this._activeHop = null;
    this.stateClock = 0;
    this.stateTimer = 5.5;
    this.targetX = 8.85;
    this.targetZ = 0.45;
    this._dipRippleTimer = 0;
    this._tapSoundCooldown = 0;
    this._meowCooldown = 8.0;
    this._purrPlayed = false;
    this._watchFishIdx = 0;

    this._loadModel();
  }

  _loadModel() {
    // Graceful skip under file:// protocol to avoid CORS noise
    if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
      this.loadFailed = true;
      return;
    }

    const loader = new GLTFLoader();
    loader.load(
      this.modelUrl,
      (gltf) => {
        try {
          this._buildSkinnedCat(gltf);
        } catch (err) {
          console.warn('[RoomOrangeCat] Failed to build cat:', err);
          this.loadFailed = true;
        }
      },
      undefined,
      (err) => {
        console.warn('[RoomOrangeCat] Failed to load GLB:', err);
        this.loadFailed = true;
      }
    );
  }

  _setupFacialRig(mesh) {
    const geom = mesh.geometry;
    if (!geom?.attributes?.position) return;

    const pos = geom.attributes.position;
    const count = pos.count;
    const earWeights = new Float32Array(count * 2);
    const whiskerInfo = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      let wL = 0;
      let wR = 0;
      if (x > 0.16 && y > 0.76) {
        const wY = smoothstep(0.765, 0.875, y);
        if (z < -0.02) {
          wL = wY * wY * smoothstep(-0.02, -0.06, z);
        } else if (z > 0.02) {
          wR = wY * wY * smoothstep(0.02, 0.06, z);
        }
      }
      earWeights[i * 2] = wL;
      earWeights[i * 2 + 1] = wR;

      let wWhisker = 0;
      const absZ = Math.abs(z);
      if (x > 0.30 && y > 0.53 && y < 0.66 && absZ > 0.155) {
        const wY = smoothstep(0.53, 0.56, y) * (1 - smoothstep(0.635, 0.66, y));
        const tLen = clamp01((absZ - 0.155) / 0.095);
        wWhisker = wY * tLen * tLen;
      }
      whiskerInfo[i * 3] = wWhisker;
      whiskerInfo[i * 3 + 1] = z < 0 ? -1 : 1;
      whiskerInfo[i * 3 + 2] = y * 52.0;
    }

    geom.setAttribute('aEarWeight', new THREE.BufferAttribute(earWeights, 2));
    geom.setAttribute('aWhiskerInfo', new THREE.BufferAttribute(whiskerInfo, 3));

    const uniforms = this.uniforms;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat) continue;
      mat.customProgramCacheKey = () => 'room-orange-cat-micro-anim-v1';
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniforms.uTime;
        shader.uniforms.uBlink = uniforms.uBlink;
        shader.uniforms.uEarL = uniforms.uEarL;
        shader.uniforms.uEarR = uniforms.uEarR;
        shader.uniforms.uWhiskerAmp = uniforms.uWhiskerAmp;

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
attribute vec2 aEarWeight;
attribute vec3 aWhiskerInfo;
uniform float uTime;
uniform vec2 uEarL;
uniform vec2 uEarR;
uniform float uWhiskerAmp;
varying vec3 vCatLocalPos;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
vCatLocalPos = position;
if (aEarWeight.x > 0.001) {
  vec3 pL = vec3(0.27, 0.78, -0.09);
  vec3 relL = transformed - pL;
  float aRollL = uEarL.x * aEarWeight.x;
  float cRL = cos(aRollL), sRL = sin(aRollL);
  relL.yz = vec2(relL.y * cRL - relL.z * sRL, relL.y * sRL + relL.z * cRL);
  float aPitchL = uEarL.y * aEarWeight.x;
  float cPL = cos(aPitchL), sPL = sin(aPitchL);
  relL.xy = vec2(relL.x * cPL - relL.y * sPL, relL.x * sPL + relL.y * cPL);
  transformed = pL + relL;
}
if (aEarWeight.y > 0.001) {
  vec3 pR = vec3(0.28, 0.78, 0.11);
  vec3 relR = transformed - pR;
  float aRollR = uEarR.x * aEarWeight.y;
  float cRR = cos(aRollR), sRR = sin(aRollR);
  relR.yz = vec2(relR.y * cRR - relR.z * sRR, relR.y * sRR + relR.z * cRR);
  float aPitchR = uEarR.y * aEarWeight.y;
  float cPR = cos(aPitchR), sPR = sin(aPitchR);
  relR.xy = vec2(relR.x * cPR - relR.y * sPR, relR.x * sPR + relR.y * cPR);
  transformed = pR + relR;
}
if (aWhiskerInfo.x > 0.001) {
  float phase = aWhiskerInfo.z + aWhiskerInfo.y * 1.1;
  float waveY = sin(uTime * 3.4 + phase) * 0.011 + sin(uTime * 6.2 - phase * 1.4) * 0.0045;
  float waveX = cos(uTime * 2.7 + phase * 0.8) * 0.007;
  transformed.y += waveY * aWhiskerInfo.x * uWhiskerAmp;
  transformed.x += waveX * aWhiskerInfo.x * uWhiskerAmp;
}`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
uniform float uBlink;
varying vec3 vCatLocalPos;`
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
if (uBlink > 0.005 && vCatLocalPos.x > 0.34 && vCatLocalPos.y > 0.64 && vCatLocalPos.y < 0.76) {
  vec3 eyeRight = vec3(0.146, 0.0, 0.989);
  vec3 dL3 = vCatLocalPos - vec3(0.385, 0.699, -0.064);
  vec3 dR3 = vCatLocalPos - vec3(0.408, 0.699, 0.092);
  vec2 dL = vec2(dL3.y / 0.036, dot(dL3, eyeRight) / 0.040);
  vec2 dR = vec2(dR3.y / 0.036, dot(dR3, eyeRight) / 0.040);
  float rL2 = dot(dL, dL);
  float rR2 = dot(dR, dR);
  vec2 dEye = rL2 < rR2 ? dL : dR;
  float r2 = min(rL2, rR2);
  if (r2 < 1.18) {
    float eyeMask = 1.0 - smoothstep(0.88, 1.14, sqrt(r2));
    float ny = dEye.x;
    float nz = dEye.y;
    float curve = -0.20 * (1.0 - nz * nz) * smoothstep(0.15, 0.95, uBlink);
    float lidEdge = mix(1.08, -0.78, uBlink) + curve;
    float aboveLid = smoothstep(lidEdge - 0.06, lidEdge + 0.08, ny);
    float creaseShade = mix(0.76, 1.0, smoothstep(lidEdge, lidEdge + 0.48, ny));
    vec3 lidCol = vec3(0.80, 0.30, 0.06) * creaseShade;
    diffuseColor.rgb = mix(diffuseColor.rgb, lidCol, aboveLid * eyeMask);
    float lash = exp(-pow((ny - lidEdge) / 0.14, 2.0)) * smoothstep(0.06, 0.28, uBlink) * (1.0 - smoothstep(0.78, 1.04, abs(nz)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.04, 0.015), lash * eyeMask * 0.96);
  }
}`
          );
      };
      mat.needsUpdate = true;
    }
  }

  _buildSkinnedCat(gltf) {
    let srcMesh = null;
    gltf.scene.traverse((obj) => {
      if (!srcMesh && obj.isMesh) srcMesh = obj;
    });
    if (!srcMesh) throw new Error('No mesh found in orange_cat.glb');

    const geom = srcMesh.geometry.clone();
    geom.computeBoundingBox();
    geom.translate(0, -geom.boundingBox.min.y, -0.035);
    geom.computeBoundingBox();
    geom.computeVertexNormals();

    const pos = geom.attributes.position;
    const count = pos.count;

    // Weld UV-seam duplicate vertices so Laplacian weight smoothing crosses UV seams
    const keyToWeld = new Map();
    const vertToWeld = new Int32Array(count);
    let weldCount = 0;
    for (let i = 0; i < count; i++) {
      const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
      let wid = keyToWeld.get(k);
      if (wid === undefined) {
        wid = weldCount++;
        keyToWeld.set(k, wid);
      }
      vertToWeld[i] = wid;
    }

    let curW = new Float32Array(weldCount * BONE_COUNT);
    const weldIsLowerPaw = new Uint8Array(weldCount);
    const weldFilled = new Uint8Array(weldCount);

    for (let i = 0; i < count; i++) {
      const wid = vertToWeld[i];
      if (weldFilled[wid]) continue;
      weldFilled[wid] = 1;

      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const base = wid * BONE_COUNT;

      if (x > 0.10 && x < 0.37 && y < 0.34) {
        const zMidFront = 0.030;
        const isLeft = z < zMidFront;
        const dMid = Math.abs(z - zMidFront);
        const archThreshold = 0.008 + smoothstep(0.125, 0.22, y) * 0.042;
        const midFade = smoothstep(archThreshold, archThreshold + 0.028, dMid);
        const legMask = smoothstep(0.34, 0.22, y) * smoothstep(0.10, 0.16, x) * midFade;
        if (y < 0.095 && dMid > 0.025) weldIsLowerPaw[wid] = 1;

        const bUp = isLeft ? 4 : 7;
        const bLo = bUp + 1;
        const bPw = bUp + 2;
        const wPaw = smoothstep(0.085, 0.035, y);
        const wLo = smoothstep(0.215, 0.130, y) * (1 - wPaw);
        const wUp = Math.max(0, 1 - wLo - wPaw);
        curW[base + 1] = 1 - legMask;
        curW[base + bUp] = legMask * wUp;
        curW[base + bLo] = legMask * wLo;
        curW[base + bPw] = legMask * wPaw;
      } else if (x < 0.03 && x > -0.26 && y < 0.34) {
        const zMidBack = 0.032;
        const isLeft = z < zMidBack;
        const dMid = Math.abs(z - zMidBack);
        const archThreshold = 0.012 + smoothstep(0.085, 0.19, y) * 0.048;
        const midFade = smoothstep(archThreshold, archThreshold + 0.032, dMid);
        const legMask = smoothstep(0.34, 0.22, y) * smoothstep(0.03, -0.04, x) * midFade;
        if (y < 0.095 && dMid > 0.025) weldIsLowerPaw[wid] = 1;

        const bUp = isLeft ? 11 : 14;
        const bLo = bUp + 1;
        const bPw = bUp + 2;
        const wPaw = smoothstep(0.085, 0.035, y);
        const wLo = smoothstep(0.220, 0.135, y) * (1 - wPaw);
        const wUp = Math.max(0, 1 - wLo - wPaw);
        curW[base + 10] = 1 - legMask;
        curW[base + bUp] = legMask * wUp;
        curW[base + bLo] = legMask * wLo;
        curW[base + bPw] = legMask * wPaw;
      } else if (x < -0.21 && y > 0.23) {
        const tMask = smoothstep(-0.21, -0.29, x);
        const wT1 = smoothstep(-0.34, -0.44, x);
        curW[base + 10] = 1 - tMask;
        curW[base + 17] = tMask * (1 - wT1);
        curW[base + 18] = tMask * wT1;
      } else if (x > 0.18 && y > 0.44) {
        const nMask = smoothstep(0.44, 0.54, y) * smoothstep(0.18, 0.24, x);
        const hMask = smoothstep(0.54, 0.64, y);
        curW[base + 1] = 1 - nMask;
        curW[base + 2] = nMask * (1 - hMask);
        curW[base + 3] = nMask * hMask;
      } else {
        const wFront = smoothstep(-0.08, 0.18, x);
        const wBack = smoothstep(0.08, -0.18, x);
        curW[base + 0] = Math.max(0, 1 - wFront - wBack);
        curW[base + 1] = wFront;
        curW[base + 10] = wBack;
      }
    }

    const neighbors = Array.from({ length: weldCount }, () => []);
    const addEdge = (a, b) => {
      if (a !== b && !neighbors[a].includes(b)) neighbors[a].push(b);
    };
    if (geom.index) {
      const idxArr = geom.index.array;
      for (let t = 0; t < idxArr.length; t += 3) {
        const wa = vertToWeld[idxArr[t]];
        const wb = vertToWeld[idxArr[t + 1]];
        const wc = vertToWeld[idxArr[t + 2]];
        addEdge(wa, wb); addEdge(wb, wa);
        addEdge(wb, wc); addEdge(wc, wb);
        addEdge(wc, wa); addEdge(wa, wc);
      }
    }

    let nextW = new Float32Array(weldCount * BONE_COUNT);
    for (let pass = 0; pass < 4; pass++) {
      for (let w = 0; w < weldCount; w++) {
        const nb = neighbors[w];
        const base = w * BONE_COUNT;
        if (nb.length === 0) {
          for (let b = 0; b < BONE_COUNT; b++) nextW[base + b] = curW[base + b];
          continue;
        }
        const keepSelf = weldIsLowerPaw[w] ? 0.85 : 0.62;
        const shareNb = (1.0 - keepSelf) / nb.length;
        for (let b = 0; b < BONE_COUNT; b++) {
          let avg = 0;
          for (let k = 0; k < nb.length; k++) {
            avg += curW[nb[k] * BONE_COUNT + b];
          }
          nextW[base + b] = curW[base + b] * keepSelf + avg * shareNb;
        }
      }
      const tmp = curW;
      curW = nextW;
      nextW = tmp;
    }

    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const wBase = vertToWeld[i] * BONE_COUNT;
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      let v0 = -1, v1 = -1, v2 = -1, v3 = -1;
      for (let b = 0; b < BONE_COUNT; b++) {
        const val = curW[wBase + b];
        if (val <= 0.0001) continue;
        if (val > v0) {
          v3 = v2; b3 = b2; v2 = v1; b2 = b1; v1 = v0; b1 = b0; v0 = val; b0 = b;
        } else if (val > v1) {
          v3 = v2; b3 = b2; v2 = v1; b2 = b1; v1 = val; b1 = b;
        } else if (val > v2) {
          v3 = v2; b3 = b2; v2 = val; b2 = b;
        } else if (val > v3) {
          v3 = val; b3 = b;
        }
      }
      v0 = Math.max(0, v0);
      v1 = Math.max(0, v1);
      v2 = Math.max(0, v2);
      v3 = Math.max(0, v3);
      const sum = v0 + v1 + v2 + v3 || 1;
      const base = i * 4;
      skinIndices[base] = b0;
      skinIndices[base + 1] = b1;
      skinIndices[base + 2] = b2;
      skinIndices[base + 3] = b3;
      skinWeights[base] = v0 / sum;
      skinWeights[base + 1] = v1 / sum;
      skinWeights[base + 2] = v2 / sum;
      skinWeights[base + 3] = v3 / sum;
    }

    geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

    const mat = Array.isArray(srcMesh.material) ? srcMesh.material[0].clone() : srcMesh.material.clone();
    if ('envMapIntensity' in mat) mat.envMapIntensity = 1.25;

    const bones = [];
    for (let b = 0; b < BONE_COUNT; b++) bones.push(new THREE.Bone());

    bones[0].position.set(0.05, 0.36, 0.0);
    bones[1].position.set(0.12, 0.02, 0.0);
    bones[0].add(bones[1]);
    bones[2].position.set(0.11, 0.12, 0.0);
    bones[3].position.set(0.08, 0.11, 0.0);
    bones[1].add(bones[2]);
    bones[2].add(bones[3]);

    // Front legs (true center z = -0.058 / +0.106)
    bones[4].position.set(0.09, -0.05, -0.058);
    bones[5].position.set(0, -0.15, 0);
    bones[6].position.set(0, -0.12, 0);
    bones[1].add(bones[4]); bones[4].add(bones[5]); bones[5].add(bones[6]);

    bones[7].position.set(0.09, -0.05, 0.106);
    bones[8].position.set(0, -0.15, 0);
    bones[9].position.set(0, -0.12, 0);
    bones[1].add(bones[7]); bones[7].add(bones[8]); bones[8].add(bones[9]);

    bones[10].position.set(-0.14, 0.0, 0.0);
    bones[0].add(bones[10]);

    // Back legs (true center z = -0.072 / +0.142)
    bones[11].position.set(-0.06, -0.04, -0.072);
    bones[12].position.set(0, -0.15, 0);
    bones[13].position.set(0, -0.12, 0);
    bones[10].add(bones[11]); bones[11].add(bones[12]); bones[12].add(bones[13]);

    bones[14].position.set(-0.06, -0.04, 0.142);
    bones[15].position.set(0, -0.15, 0);
    bones[16].position.set(0, -0.12, 0);
    bones[10].add(bones[14]); bones[14].add(bones[15]); bones[15].add(bones[16]);

    bones[17].position.set(-0.16, -0.02, 0.0);
    bones[18].position.set(-0.12, 0.02, 0.0);
    bones[10].add(bones[17]); bones[17].add(bones[18]);

    const skinned = new THREE.SkinnedMesh(geom, mat);
    skinned.add(bones[0]);
    skinned.bind(new THREE.Skeleton(bones));
    skinned.frustumCulled = false;
    skinned.castShadow = this.graphicsQuality !== 'low';
    skinned.receiveShadow = true;

    const size = new THREE.Vector3();
    geom.boundingBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    skinned.scale.setScalar(2.35 / maxDim);

    this._setupFacialRig(skinned);
    this.skinnedMesh = skinned;
    this.bones = bones;
    this.root.add(skinned);
    this.root.visible = true;
    this.loaded = true;
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality === 'low' ? 'low' : 'high';
    if (this.skinnedMesh) {
      this.skinnedMesh.castShadow = this.graphicsQuality !== 'low';
    }
  }

  setLightMode(modeKey) {
    if (!this.skinnedMesh) return;
    const mat = this.skinnedMesh.material;
    if (mat && 'envMapIntensity' in mat) {
      mat.envMapIntensity = modeKey === 'night' ? 0.75 : 1.25;
    }
  }

  _setShelfTargets(state, level) {
    const sh = SHELVES[level] || SHELVES[0];
    this.state = state;
    this.stateClock = 0;
    this._purrPlayed = false;

    if (state === 'walk') {
      this.targetX = sh.minX + Math.random() * (sh.maxX - sh.minX);
      this.targetZ = sh.minZ + Math.random() * (sh.maxZ - sh.minZ);
      this.stateTimer = 4.8 + Math.random() * 2.8;
    } else if (state === 'watch') {
      this.targetX = level === 0 ? 8.65 : sh.landX;
      this.targetZ = sh.landZ;
      this.stateTimer = 5.2 + Math.random() * 3.0;
    } else if (state === 'tap_glass') {
      this.targetX = SHELVES[0].minX;
      this.targetZ = 2.35;
      this.stateTimer = 5.0;
    } else if (state === 'stretch') {
      this.targetX = 8.75;
      this.targetZ = 2.35;
      this.stateTimer = 4.2;
    } else if (state === 'dip_paw') {
      this.targetX = 8.05;
      this.targetZ = 2.45;
      this.stateTimer = 6.2;
    }
  }

  _beginNextHop() {
    if (this._hopQueue.length === 0) {
      this._activeHop = null;
      this._setShelfTargets(this._pendingState, this.level);
      return;
    }
    const toLevel = this._hopQueue.shift();
    const fromLevel = this.level;
    const fromShelf = SHELVES[fromLevel];
    const toShelf = SHELVES[toLevel];
    const isUp = toLevel > fromLevel;
    const edgeX = isUp ? fromShelf.launchUpX : fromShelf.launchDownX;
    const edgeZ = isUp ? fromShelf.launchUpZ : fromShelf.launchDownZ;
    this._activeHop = {
      fromLevel,
      toLevel,
      isUp,
      phase: 'walk_edge', // 'walk_edge' -> 'look' -> 'crouch' -> 'air' -> 'land'
      clock: 0,
      edgeX,
      edgeZ,
      fromX: edgeX,
      fromY: fromShelf.y,
      fromZ: edgeZ,
      landX: toShelf.landX,
      landZ: toShelf.landZ,
      trillPlayed: false,
    };
  }

  _requestTransition(targetState, targetLevel) {
    this._pendingState = targetState;
    if (targetLevel === this.level) {
      this._setShelfTargets(targetState, targetLevel);
      return;
    }
    this._hopQueue = [];
    const dir = targetLevel > this.level ? 1 : -1;
    for (let lv = this.level + dir; dir > 0 ? lv <= targetLevel : lv >= targetLevel; lv += dir) {
      this._hopQueue.push(lv);
    }
    this._beginNextHop();
  }

  _pickNextAutoState() {
    if (this.level === 2) {
      this._requestTransition('watch', 0);
      return;
    }
    if (this.level === 1) {
      if (Math.random() < 0.45) {
        this._requestTransition('dip_paw', 2);
      } else {
        this._requestTransition('watch', 0);
      }
      return;
    }
    let next = LOUNGE_BEHAVIORS[Math.floor(Math.random() * LOUNGE_BEHAVIORS.length)];
    if (next === this.state) next = 'watch';
    if (next === 'dip_paw') {
      this._requestTransition('dip_paw', 2);
    } else if (next === 'climb_mid') {
      this._requestTransition('watch', 1);
    } else {
      this._requestTransition(next, 0);
    }
  }

  _updateMicroAnimations(dt, elapsed) {
    this.uniforms.uTime.value = elapsed;

    if (this._blinkPhase > 0) {
      this._blinkPhase += dt;
      const tClose = 0.085;
      const tHold = 0.045;
      const tOpen = 0.135;
      const total = tClose + tHold + tOpen;
      if (this._blinkPhase < tClose) {
        const u = this._blinkPhase / tClose;
        this.uniforms.uBlink.value = u * u * (3 - 2 * u);
      } else if (this._blinkPhase < tClose + tHold) {
        this.uniforms.uBlink.value = 1.0;
      } else if (this._blinkPhase < total) {
        const u = (this._blinkPhase - tClose - tHold) / tOpen;
        this.uniforms.uBlink.value = 1.0 - u * u * (3 - 2 * u);
      } else {
        this.uniforms.uBlink.value = 0;
        if (this._doubleBlinkQueued) {
          this._doubleBlinkQueued = false;
          this._blinkPhase = 0.001;
        } else {
          this._blinkPhase = 0;
          this._blinkTimer = 2.3 + Math.random() * 2.5;
        }
      }
    } else {
      this.uniforms.uBlink.value = 0;
      this._blinkTimer -= dt;
      if (this._blinkTimer <= 0) {
        this._blinkPhase = 0.001;
        this._doubleBlinkQueued = Math.random() < 0.28;
      }
    }

    const idleRollL = Math.sin(elapsed * 1.45) * 0.045;
    const idlePitchL = Math.cos(elapsed * 1.15) * 0.032;
    const idleRollR = Math.sin(elapsed * 1.35 + 1.4) * 0.045;
    const idlePitchR = Math.cos(elapsed * 1.05 + 0.9) * 0.032;

    let flickL = 0;
    let flickR = 0;
    if (this._earActive) {
      this._earPhase += dt;
      const dur = this._earMode === 2 ? 0.56 : 0.38;
      if (this._earPhase >= dur) {
        this._earActive = false;
        this._earTimer = 1.8 + Math.random() * 2.0;
      } else {
        const u = this._earPhase / dur;
        if (this._earMode === 0) {
          flickL = Math.sin(u * Math.PI * 2) * (1 - u * 0.35) * 0.28;
        } else if (this._earMode === 1) {
          flickR = Math.sin(u * Math.PI * 2) * (1 - u * 0.35) * 0.28;
        } else {
          flickL = Math.sin(u * Math.PI * 2.2) * (1 - u * 0.3) * 0.26;
          flickR = Math.sin(Math.max(0, u - 0.14) * Math.PI * 2.2) * (1 - u * 0.3) * 0.26;
        }
      }
    } else {
      this._earTimer -= dt;
      if (this._earTimer <= 0) {
        this._earActive = true;
        this._earPhase = 0;
        this._earMode = Math.floor(Math.random() * 3);
      }
    }

    this.uniforms.uEarL.value.set(idleRollL - flickL, idlePitchL - Math.abs(flickL) * 0.65);
    this.uniforms.uEarR.value.set(idleRollR + flickR, idlePitchR - Math.abs(flickR) * 0.65);
  }

  update(dt, elapsed, { fishEntities = null, onDipWater = null, onCatSound = null } = {}) {
    if (!this.loaded || !this.bones) return;

    if (this.graphicsQuality === 'low') {
      this._lowAccumDt += dt;
      if (this._lowAccumDt < 0.032) return;
      dt = this._lowAccumDt;
      this._lowAccumDt = 0;
    }

    const b = this.bones;
    const smooth = Math.min(1, dt * 6.8);
    this.stateClock += dt;
    this._meowCooldown = Math.max(0, this._meowCooldown - dt);
    this._tapSoundCooldown = Math.max(0, this._tapSoundCooldown - dt);

    if (!this._activeHop) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this._pickNextAutoState();
      }
    }

    const root = b[0];
    const spineF = b[1], neck = b[2], head = b[3];
    const flU = b[4], flL = b[5], flP = b[6];
    const frU = b[7], frL = b[8], frP = b[9];
    const spineB = b[10];
    const blU = b[11], blL = b[12], blP = b[13];
    const brU = b[14], brL = b[15], brP = b[16];
    const tail0 = b[17], tail1 = b[18];

    const phi = elapsed * 5.2;
    let walking = false;
    let rootY = 0.36 + Math.sin(elapsed * 2.1) * 0.006; // subtle idle breathing
    let rootRotX = 0;
    let rootRotZ = 0;
    let spineFRotY = 0, spineFRotZ = 0;
    let spineBRotY = 0, spineBRotZ = 0;
    let neckRotY = 0, neckRotZ = 0;
    let headRotX = 0, headRotY = 0, headRotZ = 0;
    let flScaleY = 1.0;
    let tailAmp = 0.14;
    let tailFreq = 2.2;

    if (this._activeHop) {
      const hop = this._activeHop;
      const fromShelf = SHELVES[hop.fromLevel];
      const toShelf = SHELVES[hop.toLevel];
      hop.clock += dt;

      if (hop.phase === 'walk_edge') {
        const dx = hop.edgeX - this.root.position.x;
        const dz = hop.edgeZ - this.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.14) {
          walking = true;
          this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.atan2(-dz, dx), dt * 5.0);
          const step = Math.min(dist, 0.92 * dt);
          this.root.position.x += (dx / dist) * step;
          this.root.position.z += (dz / dist) * step;
        } else {
          hop.phase = 'look';
          hop.clock = 0;
        }
      } else if (hop.phase === 'look') {
        // Slowly raise (or lower) head & neck to look at target shelf before jumping
        const aimDx = hop.landX - this.root.position.x;
        const aimDz = hop.landZ - this.root.position.z;
        const aimYaw = Math.hypot(aimDx, aimDz) > 0.05 ? Math.atan2(-aimDz, aimDx) : Math.PI;
        this.root.rotation.y = lerpAngle(this.root.rotation.y, aimYaw, dt * 4.5);

        const u = smoothstep(0, 0.75, hop.clock);
        const dirSign = hop.isUp ? 1 : -1;
        neckRotZ = dirSign * 0.36 * u;
        headRotZ = dirSign * 0.28 * u;
        spineFRotZ = dirSign * 0.08 * u;
        resetLegNeutral(flU, flL, flP, smooth);
        resetLegNeutral(frU, frL, frP, smooth);
        resetLegNeutral(blU, blL, blP, smooth);
        resetLegNeutral(brU, brL, brP, smooth);
        tailAmp = 0.18;
        tailFreq = 2.8;
        if (hop.clock >= 0.75) {
          hop.phase = 'crouch';
          hop.clock = 0;
        }
      } else if (hop.phase === 'crouch') {
        if (!hop.trillPlayed) {
          hop.trillPlayed = true;
          onCatSound?.('trill');
        }
        const u = smoothstep(0, 0.55, hop.clock);
        const dirSign = hop.isUp ? 1 : -1;
        rootY = lerpVal(0.36, 0.25, u);
        rootRotZ = hop.isUp ? -0.10 * u : 0.08 * u;
        neckRotZ = dirSign * 0.38;
        headRotZ = dirSign * 0.26;
        flU.rotation.z = lerpVal(flU.rotation.z, 0.28, smooth);
        frU.rotation.z = lerpVal(frU.rotation.z, 0.28, smooth);
        blU.rotation.z = lerpVal(blU.rotation.z, 0.52, smooth);
        brU.rotation.z = lerpVal(brU.rotation.z, 0.52, smooth);
        blL.rotation.z = lerpVal(blL.rotation.z, -0.82, smooth);
        brL.rotation.z = lerpVal(brL.rotation.z, -0.82, smooth);
        if (hop.clock >= 0.55) {
          hop.phase = 'air';
          hop.clock = 0;
          hop.fromX = this.root.position.x;
          hop.fromY = this.root.position.y;
          hop.fromZ = this.root.position.z;
        }
      } else if (hop.phase === 'air') {
        const dur = 0.82;
        const u = Math.min(1, hop.clock / dur);
        // Asymmetric feline leap: jumping UP climbs steeply before carrying onto ledge;
        // jumping DOWN clears the upper lip horizontally before dropping smoothly
        const ux = hop.isUp ? Math.pow(u, 1.55) : 1 - Math.pow(1 - u, 1.85);
        const uy = hop.isUp ? 1 - Math.pow(1 - u, 2.45) : Math.pow(u, 2.15);
        const arcH = hop.isUp ? 0.68 : 0.52;
        this.root.position.x = THREE.MathUtils.lerp(hop.fromX, hop.landX, ux);
        this.root.position.z = THREE.MathUtils.lerp(hop.fromZ, hop.landZ, ux);
        this.root.position.y = THREE.MathUtils.lerp(fromShelf.y, toShelf.y, uy) + Math.sin(u * Math.PI) * arcH;
        const aimYaw = Math.atan2(-(hop.landZ - hop.fromZ), hop.landX - hop.fromX);
        this.root.rotation.y = lerpAngle(this.root.rotation.y, aimYaw, dt * 6.0);
        rootRotZ = Math.cos(u * Math.PI) * (hop.isUp ? 0.34 : 0.22);
        neckRotZ = Math.cos(u * Math.PI) * 0.22;
        flU.rotation.z = lerpVal(flU.rotation.z, 0.72, smooth);
        frU.rotation.z = lerpVal(frU.rotation.z, 0.72, smooth);
        blU.rotation.z = lerpVal(blU.rotation.z, -0.62, smooth);
        brU.rotation.z = lerpVal(brU.rotation.z, -0.62, smooth);
        if (u >= 1) {
          hop.phase = 'land';
          hop.clock = 0;
          this.level = hop.toLevel;
          this.root.position.set(hop.landX, toShelf.y, hop.landZ);
        }
      } else if (hop.phase === 'land') {
        const u = Math.min(1, hop.clock / 0.42);
        const dip = Math.sin(u * Math.PI);
        rootY = 0.36 - dip * 0.08;
        flU.rotation.z = lerpVal(flU.rotation.z, 0.16 * dip, smooth);
        frU.rotation.z = lerpVal(frU.rotation.z, 0.16 * dip, smooth);
        blU.rotation.z = lerpVal(blU.rotation.z, 0.18 * dip, smooth);
        brU.rotation.z = lerpVal(brU.rotation.z, 0.18 * dip, smooth);
        flL.rotation.z = lerpVal(flL.rotation.z, -0.25 * dip, smooth);
        frL.rotation.z = lerpVal(frL.rotation.z, -0.25 * dip, smooth);
        if (u >= 1) {
          if (this._hopQueue.length === 0 && this._meowCooldown <= 0 && Math.random() < 0.45) {
            this._meowCooldown = 14.0;
            onCatSound?.('meow');
          }
          this._beginNextHop();
        }
      }
    } else if (this.state === 'walk') {
      const sh = SHELVES[this.level] || SHELVES[0];
      walking = true;
      const dx = this.targetX - this.root.position.x;
      const dz = this.targetZ - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.16) {
        this.targetX = sh.minX + Math.random() * (sh.maxX - sh.minX);
        this.targetZ = sh.minZ + Math.random() * (sh.maxZ - sh.minZ);
      } else {
        const yaw = Math.atan2(-dz, dx);
        this.root.rotation.y = lerpAngle(this.root.rotation.y, yaw, dt * 4.5);
        const step = Math.min(dist, 0.88 * dt);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
      }
      rootY = 0.36 + Math.abs(Math.sin(phi)) * 0.018;
      rootRotX = Math.sin(phi) * 0.035;
      neckRotZ = Math.cos(phi * 2) * 0.035;
      headRotZ = Math.cos(phi * 2) * 0.025;
      tailAmp = 0.22;
      tailFreq = 3.2;
    } else if (this.state === 'watch') {
      const dx = this.targetX - this.root.position.x;
      const dz = this.targetZ - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.16) {
        walking = true;
        this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.atan2(-dz, dx), dt * 4.5);
        const step = Math.min(dist, 0.85 * dt);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
      } else {
        let lookX = 2.5;
        let lookY = -1.0;
        let lookZ = 0.2;
        if (fishEntities && fishEntities.length > 0) {
          const fish = fishEntities[this._watchFishIdx % fishEntities.length];
          if (fish?.group) {
            lookX = fish.group.position.x;
            lookY = fish.group.position.y;
            lookZ = fish.group.position.z;
          }
          if (Math.floor(this.stateClock * 0.35) !== Math.floor((this.stateClock - dt) * 0.35)) {
            this._watchFishIdx = (this._watchFishIdx + 1) % fishEntities.length;
          }
        }
        const lookYaw = Math.atan2(-(lookZ - this.root.position.z), lookX - this.root.position.x);
        this.root.rotation.y = lerpAngle(this.root.rotation.y, lookYaw, dt * 3.2);
        const dy = clamp01((lookY + 3.0) / 6.5);
        neckRotY = Math.sin(elapsed * 1.1) * 0.08;
        headRotY = Math.sin(elapsed * 1.1) * 0.10;
        neckRotZ = (dy - 0.35) * 0.30;
        headRotZ = (dy - 0.35) * 0.22 + Math.sin(elapsed * 1.4) * 0.04;
      }
      if (!walking) {
        resetLegNeutral(flU, flL, flP, smooth);
        resetLegNeutral(frU, frL, frP, smooth);
        resetLegNeutral(blU, blL, blP, smooth);
        resetLegNeutral(brU, brL, brP, smooth);
      }
    } else if (this.state === 'tap_glass') {
      const dx = this.targetX - this.root.position.x;
      const dz = this.targetZ - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.15) {
        walking = true;
        this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.atan2(-dz, dx), dt * 5);
        const step = Math.min(dist, 0.98 * dt);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
      } else {
        this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.PI, dt * 5);
        const pat = Math.sin(elapsed * 6.5);
        if (pat > 0.88 && this._tapSoundCooldown <= 0) {
          this._tapSoundCooldown = 0.65;
          onCatSound?.('tap_glass');
        }
        spineFRotZ = 0.16;
        neckRotZ = -0.08;
        flScaleY = 1.04;
        flU.rotation.z = lerpVal(flU.rotation.z, 0.92 + pat * 0.12, smooth);
        flL.rotation.z = lerpVal(flL.rotation.z, -0.10 + pat * 0.14, smooth);
        flP.rotation.z = lerpVal(flP.rotation.z, 0.16, smooth);
        resetLegNeutral(frU, frL, frP, smooth);
        resetLegNeutral(blU, blL, blP, smooth);
        resetLegNeutral(brU, brL, brP, smooth);
        tailAmp = 0.28;
        tailFreq = 4.2;
      }
    } else if (this.state === 'stretch') {
      if (!this._purrPlayed) {
        this._purrPlayed = true;
        onCatSound?.('purr');
      }
      rootY = 0.32;
      rootRotZ = -0.20;
      spineFRotZ = -0.10;
      neckRotZ = 0.18;
      headRotZ = 0.16;
      flU.rotation.z = lerpVal(flU.rotation.z, 0.82, smooth);
      flL.rotation.z = lerpVal(flL.rotation.z, 0.12, smooth);
      flP.rotation.z = lerpVal(flP.rotation.z, -0.35, smooth);
      frU.rotation.z = lerpVal(frU.rotation.z, 0.82, smooth);
      frL.rotation.z = lerpVal(frL.rotation.z, 0.12, smooth);
      frP.rotation.z = lerpVal(frP.rotation.z, -0.35, smooth);
      blU.rotation.z = lerpVal(blU.rotation.z, -0.22, smooth);
      blL.rotation.z = lerpVal(blL.rotation.z, 0.14, smooth);
      blP.rotation.z = lerpVal(blP.rotation.z, 0, smooth);
      brU.rotation.z = lerpVal(brU.rotation.z, -0.22, smooth);
      brL.rotation.z = lerpVal(brL.rotation.z, 0.14, smooth);
      brP.rotation.z = lerpVal(brP.rotation.z, 0, smooth);
    } else if (this.state === 'dip_paw') {
      const dx = this.targetX - this.root.position.x;
      const dz = this.targetZ - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.14) {
        walking = true;
        this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.atan2(-dz, dx), dt * 5);
        const step = Math.min(dist, 0.85 * dt);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
      } else {
        this.root.rotation.y = lerpAngle(this.root.rotation.y, Math.PI, dt * 5);
        spineFRotZ = -0.22;
        neckRotZ = -0.26;
        headRotZ = -0.18;
        flScaleY = 1.06;
        const cycle = this.stateClock % 3.2;
        if (cycle < 2.1) {
          const dip = Math.sin(Math.min(1, cycle / 1.4) * Math.PI * 0.5);
          flU.rotation.z = lerpVal(flU.rotation.z, 0.72 + dip * 0.30, smooth);
          flL.rotation.z = lerpVal(flL.rotation.z, -0.35 - dip * 0.22, smooth);
          this._dipRippleTimer -= dt;
          if (dip > 0.7 && this._dipRippleTimer <= 0) {
            this._dipRippleTimer = 0.65;
            onDipWater?.(6.65, 3.76, 2.45);
            onCatSound?.('water_dip');
          }
        } else {
          flU.rotation.z = lerpVal(flU.rotation.z, 0.85, smooth);
          flL.rotation.z = lerpVal(flL.rotation.z, -0.45 + Math.sin(elapsed * 26) * 0.16, smooth);
        }
        resetLegNeutral(frU, frL, frP, smooth);
        resetLegNeutral(blU, blL, blP, smooth);
        resetLegNeutral(brU, brL, brP, smooth);
        tailAmp = 0.24;
        tailFreq = 3.2;
      }
    }

    if (walking) {
      applyLegStride(blU, blL, blP, phi, false, smooth);
      applyLegStride(flU, flL, flP, phi + Math.PI * 0.5, true, smooth);
      applyLegStride(brU, brL, brP, phi + Math.PI, false, smooth);
      applyLegStride(frU, frL, frP, phi + Math.PI * 1.5, true, smooth);
    }

    root.position.y = lerpVal(root.position.y, rootY, smooth);
    root.rotation.x = lerpVal(root.rotation.x, rootRotX, smooth);
    root.rotation.z = lerpVal(root.rotation.z, rootRotZ, smooth);

    spineF.rotation.y = lerpVal(spineF.rotation.y, spineFRotY, smooth);
    spineF.rotation.z = lerpVal(spineF.rotation.z, spineFRotZ, smooth);
    spineB.rotation.y = lerpVal(spineB.rotation.y, spineBRotY, smooth);
    spineB.rotation.z = lerpVal(spineB.rotation.z, spineBRotZ, smooth);

    neck.rotation.y = lerpVal(neck.rotation.y, neckRotY, smooth);
    neck.rotation.z = lerpVal(neck.rotation.z, neckRotZ, smooth);
    head.rotation.x = lerpVal(head.rotation.x, headRotX, smooth);
    head.rotation.y = lerpVal(head.rotation.y, headRotY, smooth);
    head.rotation.z = lerpVal(head.rotation.z, headRotZ, smooth);

    flU.scale.y = lerpVal(flU.scale.y, flScaleY, smooth);

    const tw = Math.sin(elapsed * tailFreq) * tailAmp;
    tail0.rotation.x = tw;
    tail1.rotation.x = tw * 0.85;

    this._updateMicroAnimations(dt, elapsed);
  }

  dispose() {
    if (this.skinnedMesh) {
      this.skinnedMesh.geometry?.dispose();
      const mats = Array.isArray(this.skinnedMesh.material)
        ? this.skinnedMesh.material
        : [this.skinnedMesh.material];
      for (const m of mats) {
        m?.map?.dispose();
        m?.normalMap?.dispose();
        m?.roughnessMap?.dispose();
        m?.metalnessMap?.dispose();
        m?.dispose();
      }
      this.skinnedMesh.skeleton?.dispose();
      this.skinnedMesh = null;
    }
    this.bones = null;
    this.parentGroup.remove(this.root);
  }
}
