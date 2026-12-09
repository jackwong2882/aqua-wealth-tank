import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ---------- URL Params (for automated verification shots & clean captures) ----------
const params = new URLSearchParams(window.location.search);
const initStateParam = params.get('state') || '';
const initFocusParam = params.get('focus') || 'all';
const debugBlinkParam = params.get('blink');
const debugEarParam = params.get('ear');
const walkPhaseParam = params.get('walkPhase');
let modelMode = params.get('model') === 'old' ? 'old' : 'tripo';
let paused = params.get('static') === '1';
if (params.get('clean') === '1') document.body.classList.add('clean');

// ---------- Scene, Camera, Renderer ----------
const host = document.getElementById('canvas-host');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdaf0fa);
scene.fog = new THREE.FogExp2(0xdaf0fa, 0.015);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
host.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.65;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 1.8;
controls.maxDistance = 17;
controls.maxPolarAngle = Math.PI * 0.56;

// Warm sunlit IFC room lighting (key sunlight + soft window sky fill + warm bounce)
const hemi = new THREE.HemisphereLight(0xeef9ff, 0x9b744d, 1.3);
scene.add(hemi);

const sunKey = new THREE.DirectionalLight(0xfff5df, 2.25);
sunKey.position.set(5.5, 9.5, 7.5);
sunKey.castShadow = true;
sunKey.shadow.mapSize.set(1024, 1024);
sunKey.shadow.camera.near = 1;
sunKey.shadow.camera.far = 28;
sunKey.shadow.camera.left = -7;
sunKey.shadow.camera.right = 7;
sunKey.shadow.camera.top = 7;
sunKey.shadow.camera.bottom = -5;
scene.add(sunKey);

const skyRim = new THREE.DirectionalLight(0x88e6ff, 0.95);
skyRim.position.set(-6, 5, -5);
scene.add(skyRim);

const warmFill = new THREE.PointLight(0xffdfb0, 0.65, 16);
warmFill.position.set(3.5, 2.5, 4.5);
scene.add(warmFill);

// ---------- Deterministic RNG ----------
function seededRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ---------- High-Detail Fur, Head & Eye Procedural Textures ----------
function makeTabbyFurTextures() {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, size, size);

  // Base warm ginger marmalade coat gradient + cream underbelly (top of sphere = back)
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#c8601d');
  bg.addColorStop(0.32, '#e88332');
  bg.addColorStop(0.62, '#f5a551');
  bg.addColorStop(0.76, '#fbd08e');
  bg.addColorStop(0.86, '#fff4df');
  bg.addColorStop(1.0, '#fff9ee');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Classic cinnamon tabby mackerel stripes along flanks & dorsal saddle
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const xBase = (i + 0.5) * (size / 8);
    ctx.beginPath();
    ctx.moveTo(xBase, size * 0.05);
    ctx.quadraticCurveTo(xBase + (i % 2 === 0 ? 18 : -16), size * 0.36, xBase + 6, size * 0.66);
    ctx.strokeStyle = 'rgba(138, 52, 12, 0.34)';
    ctx.lineWidth = 14 + (i % 3) * 4;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // 4,200+ fine directional hair strands across color + bump maps for true velvety fur sheen!
  const r = seededRand(202612);
  const furColors = [
    'rgba(255, 224, 174, 0.42)',
    'rgba(246, 152, 62, 0.44)',
    'rgba(209, 98, 28, 0.38)',
    'rgba(148, 56, 14, 0.28)',
  ];
  ctx.lineCap = 'round';
  bctx.lineCap = 'round';

  for (let i = 0; i < 4200; i++) {
    const x = r() * size;
    const y = r() * size;
    const len = 7 + r() * 11;
    const angle = (Math.PI * 0.5) + (r() - 0.5) * 0.36; // slight natural grain
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;

    if (y > size * 0.78) {
      ctx.strokeStyle = r() > 0.35 ? 'rgba(255, 251, 240, 0.52)' : 'rgba(245, 212, 165, 0.32)';
    } else {
      ctx.strokeStyle = furColors[Math.floor(r() * furColors.length)];
    }
    ctx.lineWidth = 1.05 + r() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();

    bctx.strokeStyle = r() > 0.45 ? 'rgba(232, 232, 232, 0.48)' : 'rgba(42, 42, 42, 0.42)';
    bctx.lineWidth = 1.1;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + dx, y + dy);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

function makeHeadFurTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');

  // Ginger head coat -> soft cream chin/cheeks
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#d87124');
  grad.addColorStop(0.55, '#f29f46');
  grad.addColorStop(0.82, '#fbe0b6');
  grad.addColorStop(1.0, '#fff7ea');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  // Classic tabby "M" forehead markings centered around u=0.5 (front +Z face)
  g.strokeStyle = 'rgba(132, 48, 12, 0.55)';
  g.lineCap = 'round';
  g.lineWidth = 5;
  [
    [0.44, 0.24, 0.46, 0.38],
    [0.5, 0.22, 0.5, 0.37],
    [0.56, 0.24, 0.54, 0.38],
  ].forEach(([x0, y0, x1, y1]) => {
    g.beginPath();
    g.moveTo(x0 * size, y0 * size);
    g.lineTo(x1 * size, y1 * size);
    g.stroke();
  });

  // Subtle cheek tabby mascara lines
  g.lineWidth = 3.5;
  [-1, 1].forEach((s) => {
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(size * (0.5 + s * 0.14), size * (0.52 + k * 0.06));
      g.quadraticCurveTo(size * (0.5 + s * 0.22), size * (0.54 + k * 0.07), size * (0.5 + s * 0.3), size * (0.5 + k * 0.05));
      g.stroke();
    }
  });

  // Fine directional fur strokes radiating softly from nose
  const r = seededRand(9921);
  for (let i = 0; i < 1600; i++) {
    const x = r() * size;
    const y = r() * size;
    const len = 4 + r() * 7;
    const a = (Math.PI * 0.5) + (r() - 0.5) * 0.4;
    g.strokeStyle = y > size * 0.72 ? 'rgba(255, 250, 238, 0.42)' : r() > 0.5 ? 'rgba(255, 218, 160, 0.36)' : 'rgba(168, 72, 18, 0.26)';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCatEyeTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');

  // Luminous golden-amber to warm olive-emerald iris + crisp almond pupil
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rad = g.createRadialGradient(cx, cy, 8, cx, cy, 56);
  rad.addColorStop(0.0, '#85d64a');
  rad.addColorStop(0.45, '#f0b62b');
  rad.addColorStop(0.85, '#c77416');
  rad.addColorStop(1.0, '#4a260a');
  g.fillStyle = rad;
  g.fillRect(0, 0, size, size);

  // Subtle iris radial fibers
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    g.lineTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54);
    g.strokeStyle = 'rgba(255, 240, 170, 0.16)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  // Sharp vertical cat pupil
  g.fillStyle = '#0c0e14';
  g.beginPath();
  g.ellipse(cx, cy, 14, 34, 0, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Stage Builder (Warm Desk + Cutaway Aquarium + Perch + Floor Cushion) ----------
function buildStage() {
  const stage = new THREE.Group();
  scene.add(stage);

  // Room sunlit back wall & cozy window glow
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf6eedf, roughness: 0.9 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 16, 0.5), wallMat);
  backWall.position.set(0, 3.5, -4.4);
  backWall.receiveShadow = true;
  stage.add(backWall);

  // Window frame hint on back-right so Victoria Harbour daylight streams in
  const winGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 6.2),
    new THREE.MeshBasicMaterial({ color: 0xaee6ff })
  );
  winGlass.position.set(2.2, 4.4, -4.12);
  stage.add(winGlass);

  // Oak wooden tabletop at y = 0 (top face at y = 0.0)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wg = woodCanvas.getContext('2d');
  wg.fillStyle = '#c8925c';
  wg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    wg.fillStyle = y % 6 === 0 ? 'rgba(255,224,182,0.14)' : 'rgba(90,52,22,0.14)';
    wg.fillRect(0, y, 256, 2);
  }
  const woodTex = new THREE.CanvasTexture(woodCanvas);
  woodTex.wrapS = THREE.RepeatWrapping;
  woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(3, 2);
  woodTex.colorSpace = THREE.SRGBColorSpace;

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.04 });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.36, 6.4), woodMat);
  desk.position.set(-0.2, -0.18, 0.0);
  desk.receiveShadow = true;
  stage.add(desk);

  // Desk right leg / cabinet support
  const legMat = new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.72 });
  const deskLeg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 5.4), legMat);
  deskLeg.position.set(4.8, -1.46, 0.0);
  deskLeg.receiveShadow = true;
  stage.add(deskLeg);

  // Room hardwood floor at y = -2.35 + cozy woven cat cushion beside desk (x = 4.0, z = 1.15)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 18),
    new THREE.MeshStandardMaterial({ color: 0xd9bf9a, roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.35;
  floor.receiveShadow = true;
  stage.add(floor);

  const cushionGroup = new THREE.Group();
  cushionGroup.position.set(6.5, -2.35, 0.8);
  const cushionBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.24, 0.24, 32),
    new THREE.MeshStandardMaterial({ color: 0x4b7b8f, roughness: 0.88 })
  );
  cushionBase.position.y = 0.12;
  cushionBase.receiveShadow = true;
  const cushionPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.0, 0.14, 28),
    new THREE.MeshStandardMaterial({ color: 0xf7ecd8, roughness: 0.92 })
  );
  cushionPad.position.y = 0.22;
  cushionPad.receiveShadow = true;
  cushionGroup.add(cushionBase, cushionPad);
  stage.add(cushionGroup);

  // Minimalist 2-step oak cat perch right next to the tank rim so cat can reach top water
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 1.25), woodMat);
  step1.position.set(1.18, 1.4, 0.15);
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 1.3), woodMat);
  step2.position.set(0.42, 2.74, 0.15); // flush beside tank right rim (-0.30), top at y = 2.81
  step2.receiveShadow = true;
  const perchPost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 12), legMat);
  perchPost1.position.set(1.45, 0.7, 0.15);
  const perchPost2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.74, 12), legMat);
  perchPost2.position.set(0.82, 1.37, -0.35);
  stage.add(step1, step2, perchPost1, perchPost2);

  // Mini Glass Aquarium on left side (x: -5.2 .. -0.3, y: 0.04 .. 2.98, water surface at y: 2.78)
  const tankW = 4.9;
  const tankH = 2.94;
  const tankD = 3.8;
  const tankCenterX = -2.75;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x16222f, roughness: 0.4, metalness: 0.5 });
  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(tankW + 0.12, 0.1, tankD + 0.12), frameMat);
  tankStand.position.set(tankCenterX, 0.05, 0);
  stage.add(tankStand);

  const sand = new THREE.Mesh(
    new THREE.BoxGeometry(tankW - 0.1, 0.24, tankD - 0.1),
    new THREE.MeshStandardMaterial({ color: 0xf4deb0, roughness: 0.92 })
  );
  sand.position.set(tankCenterX, 0.22, 0);
  sand.receiveShadow = true;
  stage.add(sand);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaef2ff,
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(tankW, tankH, tankD), glassMat);
  glassWalls.position.set(tankCenterX, 0.1 + tankH * 0.5, 0);
  stage.add(glassWalls);

  // Water volume & shiny surface at y = 2.76
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x35bfe8,
    transparent: true,
    opacity: 0.24,
    roughness: 0.15,
    depthWrite: false,
  });
  const waterBox = new THREE.Mesh(new THREE.BoxGeometry(tankW - 0.08, 2.52, tankD - 0.08), waterMat);
  waterBox.position.set(tankCenterX, 1.5, 0);
  stage.add(waterBox);

  const waterTop = new THREE.Mesh(
    new THREE.PlaneGeometry(tankW - 0.08, tankD - 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x7ae9ff,
      transparent: true,
      opacity: 0.48,
      roughness: 0.1,
      metalness: 0.15,
      side: THREE.DoubleSide,
    })
  );
  waterTop.rotation.x = -Math.PI / 2;
  waterTop.position.set(tankCenterX, 2.76, 0);
  stage.add(waterTop);

  // Corner glass frame edges
  const edgeGeo = new THREE.BoxGeometry(0.06, tankH, 0.06);
  [
    [-tankW / 2, -tankD / 2],
    [tankW / 2, -tankD / 2],
    [-tankW / 2, tankD / 2],
    [tankW / 2, tankD / 2],
  ].forEach(([ex, ez]) => {
    const post = new THREE.Mesh(edgeGeo, frameMat);
    post.position.set(tankCenterX + ex, 0.1 + tankH * 0.5, ez);
    stage.add(post);
  });

  // 2 cute colourful fish swimming inside the mini tank
  const miniFish = [];
  const fishColors = [0xff8a2b, 0xff4f8b];
  fishColors.forEach((col, idx) => {
    const fg = new THREE.Group();
    const fMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 });
    const finMat = new THREE.MeshStandardMaterial({ color: 0xffe484, roughness: 0.4, side: THREE.DoubleSide });
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), fMat);
    fb.scale.set(0.7, 0.85, 1.35);
    const ft = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 4), finMat);
    ft.rotation.x = Math.PI / 2;
    ft.scale.set(0.25, 1, 1);
    ft.position.z = -0.32;
    const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeP = new THREE.MeshBasicMaterial({ color: 0x10141c });
    [-0.1, 0.1].forEach((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeW);
      e.position.set(ex, 0.05, 0.16);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeP);
      p.position.set(ex * 1.15, 0.05, 0.2);
      fg.add(e, p);
    });
    fg.add(fb, ft);
    fg.position.set(tankCenterX + (idx === 0 ? 1.1 : -0.4), 1.45 + idx * 0.45, idx === 0 ? 0.2 : -0.5);
    stage.add(fg);
    miniFish.push({ group: fg, tail: ft, phase: idx * 2.4, startX: fg.position.x, startY: fg.position.y, dodgeTimer: 0 });
  });

  // Pooled water ripple rings (zero per-frame allocations)
  const ripplePool = [];
  const rippleGeo = new THREE.RingGeometry(0.08, 0.13, 28);
  rippleGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const rMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const rMesh = new THREE.Mesh(rippleGeo, rMat);
    rMesh.position.set(-0.75, 2.775, 0.15);
    rMesh.visible = false;
    stage.add(rMesh);
    ripplePool.push({ mesh: rMesh, mat: rMat, active: false, life: 0, maxLife: 1.1 });
  }

  return { miniFish, ripplePool };
}

function spawnWaterRipple(ripplePool, x, z) {
  for (let i = 0; i < ripplePool.length; i++) {
    const rp = ripplePool[i];
    if (!rp.active) {
      rp.active = true;
      rp.life = 0;
      rp.mesh.position.set(x, 2.775, z);
      rp.mesh.scale.setScalar(1);
      rp.mat.opacity = 0.85;
      rp.mesh.visible = true;
      return;
    }
  }
}

// ---------- Articulated High-Detail 3D Orange Tabby Cat ----------
function buildOrangeCat() {
  const { map: furMap, bumpMap: furBump } = makeTabbyFurTextures();
  const headFurMap = makeHeadFurTexture();
  const eyeTex = makeCatEyeTexture();

  // Velvety sheen material for rich sunlit orange tabby fur
  const furMat = new THREE.MeshPhysicalMaterial({
    map: furMap,
    bumpMap: furBump,
    bumpScale: 0.022,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffe4b8),
  });
  const headMat = new THREE.MeshPhysicalMaterial({
    map: headFurMap,
    bumpMap: furBump,
    bumpScale: 0.016,
    roughness: 0.82,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xffe6bf),
  });
  const creamFurMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff5e2,
    bumpMap: furBump,
    bumpScale: 0.015,
    roughness: 0.88,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xffffff),
  });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xff93a8, roughness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.14, metalness: 0.05 });
  const eyelidMat = new THREE.MeshStandardMaterial({ color: 0xe68432, roughness: 0.78, side: THREE.DoubleSide });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xfffdf8, transparent: true, opacity: 0.8 });

  const catRoot = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.62;
  catRoot.add(bodyPivot);

  // Continuous sculpted feline torso (zero gap between shoulders, ribcage & plump haunches!)
  // Planar-side UVs eliminate top-of-rump polar pinching so fur strands flow naturally head->tail.
  const torsoGeo = new THREE.SphereGeometry(0.5, 40, 28);
  {
    const pos = torsoGeo.attributes.position;
    const uv = torsoGeo.attributes.uv;
    let minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const ox = pos.getX(i), oy = pos.getY(i), oz = pos.getZ(i);
      const tz = oz * 2; // -1 rump .. +1 chest
      const ty = oy * 2; // -1 belly .. +1 spine
      // Organic feline silhouette: slightly broader haunches, supple waist, rounded chest
      const waist = 1 - 0.1 * Math.exp(-Math.pow((tz - 0.02) * 3.0, 2));
      const endTaper = Math.pow(Math.max(0.08, 1 - Math.pow(tz, 4.0)), 0.36);
      const arch = ty > 0 ? 1.02 + 0.06 * Math.exp(-Math.pow((tz + 0.25) * 2.0, 2)) : 0.96;
      const nx = ox * 2 * 0.26 * waist * endTaper;
      const ny = oy * 2 * 0.27 * waist * endTaper * arch;
      const nz = tz * 0.48;
      pos.setXYZ(i, nx, ny, nz);
      if (nz < minZ) minZ = nz;
      if (nz > maxZ) maxZ = nz;
      if (ny < minY) minY = ny;
      if (ny > maxY) maxY = ny;
    }
    const spanZ = Math.max(0.001, maxZ - minZ);
    const spanY = Math.max(0.001, maxY - minY);
    for (let i = 0; i < pos.count; i++) {
      // u: 0=tail .. 1=chest, v: 0=belly .. 1=back (top of canvas is back!)
      uv.setXY(i, (pos.getZ(i) - minZ) / spanZ, (pos.getY(i) - minY) / spanY);
    }
    pos.needsUpdate = true;
    uv.needsUpdate = true;
    torsoGeo.computeVertexNormals();
  }
  const torsoMesh = new THREE.Mesh(torsoGeo, furMat);
  torsoMesh.position.set(0, 0.01, -0.02);
  torsoMesh.castShadow = true;
  bodyPivot.add(torsoMesh);

  // Soft neck bridge connecting torso smoothly up to head
  const neckBridge = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), furMat);
  neckBridge.scale.set(0.9, 1.05, 1.05);
  neckBridge.position.set(0, 0.14, 0.33);
  bodyPivot.add(neckBridge);

  // White-cream fluffy belly cushion (proudly visible during sleep_belly!)
  const bellyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), creamFurMat);
  bellyMesh.scale.set(0.84, 0.56, 1.65);
  bellyMesh.position.set(0, -0.15, -0.02);
  bodyPivot.add(bellyMesh);

  // Front shoulder/chest pivot (tilts forward seamlessly during bow-stretch!)
  const frontTorsoPivot = new THREE.Group();
  frontTorsoPivot.position.set(0, 0.02, 0.08);
  bodyPivot.add(frontTorsoPivot);

  // Fluffy cream chest bib + soft rounded shoulder-plush collar
  const bibMesh = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), creamFurMat);
  bibMesh.scale.set(0.84, 0.92, 0.85);
  bibMesh.position.set(0, -0.02, 0.27);
  frontTorsoPivot.add(bibMesh);

  const bibLower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), creamFurMat);
  bibLower.scale.set(0.85, 0.85, 0.85);
  bibLower.position.set(0, -0.09, 0.34);
  frontTorsoPivot.add(bibLower);

  // Head + Neck Pivot
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.2, 0.32);
  frontTorsoPivot.add(neckPivot);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.13, 0.09);
  neckPivot.add(headGroup);

  // Sculpted cat skull with plump cheeks + snug eye sockets
  const skullGeo = new THREE.SphereGeometry(0.27, 28, 22);
  skullGeo.rotateY(-Math.PI * 0.5); // align U=0.5 front face toward +Z!
  const skullMesh = new THREE.Mesh(skullGeo, headMat);
  skullMesh.scale.set(1.12, 0.96, 1.02);
  skullMesh.castShadow = true;
  headGroup.add(skullMesh);

  // Fluffy cheek fur tufts on both sides of face
  const cheekTuftGeo = new THREE.ConeGeometry(0.058, 0.14, 6);
  [-1, 1].forEach((s) => {
    for (let k = 0; k < 2; k++) {
      const ct = new THREE.Mesh(cheekTuftGeo, furMat);
      ct.position.set(s * (0.25 - k * 0.02), -0.05 - k * 0.05, 0.02);
      ct.rotation.z = s * -(1.2 + k * 0.35);
      ct.rotation.y = s * 0.25;
      headGroup.add(ct);
    }
  });

  // Plump cream muzzle pads ("ω" cute cat smile), pink triangle nose & 6 whiskers
  [-0.052, 0.052].forEach((mx) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), creamFurMat);
    pad.scale.set(1.05, 0.84, 0.95);
    pad.position.set(mx, -0.072, 0.238);
    headGroup.add(pad);
  });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.045, 3), pinkMat);
  nose.rotation.x = Math.PI * 0.55;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.032, 0.286);
  headGroup.add(nose);

  const whiskerGeo = new THREE.CylinderGeometry(0.0035, 0.0012, 0.26, 5);
  whiskerGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((s) => {
    [-0.015, 0.008, 0.03].forEach((wy, idx) => {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(s * 0.16, -0.075 + wy, 0.22);
      w.rotation.z = s * (idx - 1) * 0.12;
      w.rotation.y = s * -0.22;
      headGroup.add(w);
    });
  });

  // Articulated Ears with soft pink interior & white ear fluff
  const earGeo = new THREE.ConeGeometry(0.11, 0.24, 4);
  earGeo.rotateY(Math.PI * 0.25);
  const innerEarGeo = new THREE.ConeGeometry(0.068, 0.16, 4);
  innerEarGeo.rotateY(Math.PI * 0.25);

  const buildEar = (sideSign) => {
    const pivot = new THREE.Group();
    pivot.position.set(sideSign * 0.165, 0.2, 0.01);
    pivot.rotation.z = sideSign * -0.34;
    pivot.rotation.x = 0.14;
    const outer = new THREE.Mesh(earGeo, furMat);
    outer.position.y = 0.09;
    const inner = new THREE.Mesh(innerEarGeo, pinkMat);
    inner.position.set(0, 0.075, 0.032);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 5), creamFurMat);
    tuft.position.set(0, 0.04, 0.052);
    tuft.rotation.z = sideSign * 0.4;
    pivot.add(outer, inner, tuft);
    headGroup.add(pivot);
    return pivot;
  };
  const leftEarPivot = buildEar(1);
  const rightEarPivot = buildEar(-1);

  // Expressive Glossy Cat Eyes + Animated Eyelids (blinking, happy squint, sleeping shut)
  const eyelids = [];
  const eyeBallGeo = new THREE.SphereGeometry(0.068, 16, 14);
  eyeBallGeo.rotateY(-Math.PI * 0.5);
  const lidGeo = new THREE.SphereGeometry(0.073, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);

  [-0.102, 0.102].forEach((ex, idx) => {
    const sign = ex < 0 ? -1 : 1;
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(ex, 0.032, 0.228);
    eyeGrp.rotation.y = sign * 0.22;

    const eyeball = new THREE.Mesh(eyeBallGeo, eyeMat);
    eyeball.scale.set(0.96, 1.05, 0.58);
    const sp1 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    sp1.position.set(0.016, 0.022, 0.042);

    const topLid = new THREE.Mesh(lidGeo, eyelidMat);
    topLid.scale.set(1.0, 0.12, 0.65);
    eyeGrp.add(eyeball, sp1, topLid);
    headGroup.add(eyeGrp);
    eyelids.push({ topLid, idx });
  });

  // 4 Articulated Legs using smooth rounded CapsuleGeometry (zero flat cylinder joint edges!)
  const upperCapsuleGeo = new THREE.CapsuleGeometry(0.072, 0.18, 6, 12);
  const lowerCapsuleGeo = new THREE.CapsuleGeometry(0.052, 0.15, 6, 12);
  const buildLeg = (x, y, z) => {
    const hip = new THREE.Group();
    hip.position.set(x, y, z);

    const upper = new THREE.Mesh(upperCapsuleGeo, furMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.set(0, -0.28, 0);
    hip.add(knee);

    const lower = new THREE.Mesh(lowerCapsuleGeo, creamFurMat);
    lower.position.y = -0.12;
    lower.castShadow = true;
    knee.add(lower);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), creamFurMat);
    paw.scale.set(0.95, 0.62, 1.24);
    paw.position.set(0, -0.25, 0.035);
    knee.add(paw);

    // Cute pink toe beans ("肉球") underneath each paw (visible when tapping glass / sleeping belly-up!)
    const padMain = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pinkMat);
    padMain.scale.set(1, 0.4, 1);
    padMain.position.set(0, -0.285, 0.03);
    knee.add(padMain);

    [-0.025, 0, 0.025].forEach((bx, bi) => {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), pinkMat);
      bean.position.set(bx, -0.286, 0.072 + (bi === 1 ? 0.012 : 0));
      knee.add(bean);
    });

    return { hip, knee };
  };

  const legFL = buildLeg(0.165, -0.05, 0.24);
  const legFR = buildLeg(-0.165, -0.05, 0.24);
  frontTorsoPivot.add(legFL.hip, legFR.hip);

  const legBL = buildLeg(0.175, -0.03, -0.32);
  const legBR = buildLeg(-0.175, -0.03, -0.32);
  bodyPivot.add(legBL.hip, legBR.hip);

  // 5-Segment Seamless Fluffy Tail (rounded overlapping capsules, cream tip, zero flat cylinder seams!)
  const tailSegs = [];
  let tailParent = bodyPivot;
  const tailSegGeo = new THREE.SphereGeometry(1, 14, 10);
  for (let i = 0; i < 5; i++) {
    const segPivot = new THREE.Group();
    segPivot.position.set(0, i === 0 ? 0.12 : 0, i === 0 ? -0.45 : -0.145);
    const radius = i === 4 ? 0.058 : 0.068 - i * 0.004;
    const segMesh = new THREE.Mesh(tailSegGeo, i === 4 ? creamFurMat : furMat);
    segMesh.scale.set(radius, radius * 0.96, 0.125);
    segMesh.position.z = -0.075;
    segMesh.castShadow = true;
    segPivot.add(segMesh);
    tailParent.add(segPivot);
    tailParent = segPivot;
    tailSegs.push(segPivot);
  }

  return {
    catRoot,
    bodyPivot,
    frontTorsoPivot,
    neckPivot,
    headGroup,
    leftEarPivot,
    rightEarPivot,
    eyelids,
    legFL,
    legFR,
    legBL,
    legBR,
    tailSegs,
  };
}

// ---------- Assemble Stage & Cat ----------
const { miniFish, ripplePool } = buildStage();
const cat = buildOrangeCat();
scene.add(cat.catRoot);

// Cat initial world transform on desk
cat.catRoot.position.set(1.5, 0, 0.3);
cat.catRoot.rotation.y = -Math.PI * 0.42;

// ---------- Tripo AI Static PBR GLB Cat (Step 1) ----------
const tripoCatRoot = new THREE.Group();
tripoCatRoot.position.set(1.95, 0, 0.35);
tripoCatRoot.rotation.y = -0.75;
scene.add(tripoCatRoot);

let tripoCatLoaded = false;
let tripoLoadFailed = false;
let tripoTriCount = 0;
let tripoBoneCount = 0;
let tripoBones = null; // 17-bone anatomical feline skeleton
let tripoCatScale = 1.12;
let tripoState = initStateParam || 'watch';
let tripoStateTimer = 5.5;
let tripoTargetX = 2.65;
let tripoTargetZ = 0.45;
let tripoLoc = 'desk'; // 'desk' | 'floor' | 'perch'
let tripoJumpPhase = 'none';
let tripoJumpProg = 0;
let tripoJumpFromX = 1.95;
let tripoJumpFromY = 0;
let tripoJumpFromZ = 0.35;
let tripoStateClock = 0;
let tripoDipRippleTimer = 0;

// Pre-allocated uniforms & micro-animation state for Tripo GLB (zero per-frame allocs)
const tripoUniforms = {
  uTime: { value: 0 },
  uBlink: { value: 0 },
  uEarL: { value: new THREE.Vector2(0, 0) },
  uEarR: { value: new THREE.Vector2(0, 0) },
  uWhiskerAmp: { value: 1.0 },
};

let tripoBlinkTimer = 2.6;
let tripoBlinkPhase = 0; // 0=idle, >0 active blink elapsed
let tripoDoubleBlinkQueued = false;

let tripoEarTimer = 2.1;
let tripoEarActive = false;
let tripoEarPhase = 0;
let tripoEarMode = 0; // 0=left, 1=right, 2=alternating both

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstepJS(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function setupTripoFacialRig(mesh) {
  const geom = mesh.geometry;
  if (!geom || !geom.attributes?.position) return;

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
      const wY = smoothstepJS(0.765, 0.875, y);
      if (z < -0.02) {
        const wSide = smoothstepJS(-0.02, -0.06, z);
        wL = wY * wY * wSide;
      } else if (z > 0.02) {
        const wSide = smoothstepJS(0.02, 0.06, z);
        wR = wY * wY * wSide;
      }
    }
    earWeights[i * 2] = wL;
    earWeights[i * 2 + 1] = wR;

    // Protruding whisker strands on cheeks (x > 0.30, y in [0.53, 0.66], |z| > 0.16)
    let wWhisker = 0;
    const absZ = Math.abs(z);
    if (x > 0.30 && y > 0.53 && y < 0.66 && absZ > 0.155) {
      const wY = smoothstepJS(0.53, 0.56, y) * (1 - smoothstepJS(0.635, 0.66, y));
      const tLen = clamp01((absZ - 0.155) / 0.095);
      wWhisker = wY * tLen * tLen;
    }
    whiskerInfo[i * 3] = wWhisker;
    whiskerInfo[i * 3 + 1] = z < 0 ? -1 : 1;
    whiskerInfo[i * 3 + 2] = y * 52.0;
  }

  geom.setAttribute('aEarWeight', new THREE.BufferAttribute(earWeights, 2));
  geom.setAttribute('aWhiskerInfo', new THREE.BufferAttribute(whiskerInfo, 3));

  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (let i = 0; i < mats.length; i++) {
    const mat = mats[i];
    if (!mat) continue;
    mat.customProgramCacheKey = () => 'tripo-sym-cat-micro-anim-v4';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = tripoUniforms.uTime;
      shader.uniforms.uBlink = tripoUniforms.uBlink;
      shader.uniforms.uEarL = tripoUniforms.uEarL;
      shader.uniforms.uEarR = tripoUniforms.uEarR;
      shader.uniforms.uWhiskerAmp = tripoUniforms.uWhiskerAmp;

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

function buildAnatomicalQuadCat(gltf) {
  let srcMesh = null;
  gltf.scene.traverse((obj) => {
    if (!srcMesh && obj.isMesh) srcMesh = obj;
  });
  if (!srcMesh) {
    throw new Error('No mesh found in orange_cat_sym_raw.glb');
  }

  const geom = srcMesh.geometry.clone();
  geom.computeBoundingBox();
  geom.translate(0, -geom.boundingBox.min.y, -0.035);
  geom.computeBoundingBox();
  geom.computeVertexNormals();

  const BONE_COUNT = 19;
  const pos = geom.attributes.position;
  const count = pos.count;

  // Weld duplicate UV-seam vertices so Laplacian weight smoothing crosses UV seams cleanly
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

  // 19-Bone Anatomical Feline Skeleton with true midline split (zMidFront=0.030, zMidBack=0.032)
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
      const archThreshold = 0.008 + smoothstepJS(0.125, 0.22, y) * 0.042;
      const midFade = smoothstepJS(archThreshold, archThreshold + 0.028, dMid);
      const legMask = smoothstepJS(0.34, 0.22, y) * smoothstepJS(0.10, 0.16, x) * midFade;
      if (y < 0.095 && dMid > 0.025) weldIsLowerPaw[wid] = 1;

      const bUp = isLeft ? 4 : 7;
      const bLo = bUp + 1;
      const bPw = bUp + 2;
      const wPaw = smoothstepJS(0.085, 0.035, y);
      const wLo = smoothstepJS(0.215, 0.130, y) * (1 - wPaw);
      const wUp = Math.max(0, 1 - wLo - wPaw);
      curW[base + 1] = 1 - legMask;
      curW[base + bUp] = legMask * wUp;
      curW[base + bLo] = legMask * wLo;
      curW[base + bPw] = legMask * wPaw;
    } else if (x < 0.03 && x > -0.26 && y < 0.34) {
      const zMidBack = 0.032;
      const isLeft = z < zMidBack;
      const dMid = Math.abs(z - zMidBack);
      const archThreshold = 0.012 + smoothstepJS(0.085, 0.19, y) * 0.048;
      const midFade = smoothstepJS(archThreshold, archThreshold + 0.032, dMid);
      const legMask = smoothstepJS(0.34, 0.22, y) * smoothstepJS(0.03, -0.04, x) * midFade;
      if (y < 0.095 && dMid > 0.025) weldIsLowerPaw[wid] = 1;

      const bUp = isLeft ? 11 : 14;
      const bLo = bUp + 1;
      const bPw = bUp + 2;
      const wPaw = smoothstepJS(0.085, 0.035, y);
      const wLo = smoothstepJS(0.220, 0.135, y) * (1 - wPaw);
      const wUp = Math.max(0, 1 - wLo - wPaw);
      curW[base + 10] = 1 - legMask;
      curW[base + bUp] = legMask * wUp;
      curW[base + bLo] = legMask * wLo;
      curW[base + bPw] = legMask * wPaw;
    } else if (x < -0.21 && y > 0.23) {
      const tMask = smoothstepJS(-0.21, -0.29, x);
      const wT1 = smoothstepJS(-0.34, -0.44, x);
      const wT0 = 1 - wT1;
      curW[base + 10] = 1 - tMask;
      curW[base + 17] = tMask * wT0;
      curW[base + 18] = tMask * wT1;
    } else if (x > 0.18 && y > 0.44) {
      const nMask = smoothstepJS(0.44, 0.54, y) * smoothstepJS(0.18, 0.24, x);
      const hMask = smoothstepJS(0.54, 0.64, y);
      curW[base + 1] = 1 - nMask;
      curW[base + 2] = nMask * (1 - hMask);
      curW[base + 3] = nMask * hMask;
    } else {
      const wFront = smoothstepJS(-0.08, 0.18, x);
      const wBack = smoothstepJS(0.08, -0.18, x);
      const wMid = Math.max(0, 1 - wFront - wBack);
      curW[base + 0] = wMid;
      curW[base + 1] = wFront;
      curW[base + 10] = wBack;
    }
  }

  // Build welded triangle adjacency & run 4-pass Laplacian weight smoothing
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
    const wid = vertToWeld[i];
    const wBase = wid * BONE_COUNT;
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
    let v0 = -1, v1 = -1, v2 = -1, v3 = -1;
    for (let b = 0; b < BONE_COUNT; b++) {
      const val = curW[wBase + b];
      if (val <= 0.0001) continue;
      if (val > v0) {
        v3 = v2; b3 = b2;
        v2 = v1; b2 = b1;
        v1 = v0; b1 = b0;
        v0 = val; b0 = b;
      } else if (val > v1) {
        v3 = v2; b3 = b2;
        v2 = v1; b2 = b1;
        v1 = val; b1 = b;
      } else if (val > v2) {
        v3 = v2; b3 = b2;
        v2 = val; b2 = b;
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
  if ('envMapIntensity' in mat) mat.envMapIntensity = 0.75;

  const bones = [];
  for (let b = 0; b < BONE_COUNT; b++) bones.push(new THREE.Bone());

  // 0: root
  bones[0].position.set(0.05, 0.36, 0.0);
  // 1: spineFront
  bones[1].position.set(0.12, 0.02, 0.0);
  bones[0].add(bones[1]);
  // 2: neck -> 3: head
  bones[2].position.set(0.11, 0.12, 0.0);
  bones[3].position.set(0.08, 0.11, 0.0);
  bones[1].add(bones[2]);
  bones[2].add(bones[3]);
  // 4..6: FL (true center z = -0.058)
  bones[4].position.set(0.09, -0.05, -0.058);
  bones[5].position.set(0, -0.15, 0);
  bones[6].position.set(0, -0.12, 0);
  bones[1].add(bones[4]);
  bones[4].add(bones[5]);
  bones[5].add(bones[6]);
  // 7..9: FR (true center z = +0.106)
  bones[7].position.set(0.09, -0.05, 0.106);
  bones[8].position.set(0, -0.15, 0);
  bones[9].position.set(0, -0.12, 0);
  bones[1].add(bones[7]);
  bones[7].add(bones[8]);
  bones[8].add(bones[9]);
  // 10: spineBack
  bones[10].position.set(-0.14, 0.0, 0.0);
  bones[0].add(bones[10]);
  // 11..13: BL (true center z = -0.072)
  bones[11].position.set(-0.06, -0.04, -0.072);
  bones[12].position.set(0, -0.15, 0);
  bones[13].position.set(0, -0.12, 0);
  bones[10].add(bones[11]);
  bones[11].add(bones[12]);
  bones[12].add(bones[13]);
  // 14..16: BR (true center z = +0.142)
  bones[14].position.set(-0.06, -0.04, 0.142);
  bones[15].position.set(0, -0.15, 0);
  bones[16].position.set(0, -0.12, 0);
  bones[10].add(bones[14]);
  bones[14].add(bones[15]);
  bones[15].add(bones[16]);
  // 17..18: tail
  bones[17].position.set(-0.16, -0.02, 0.0);
  bones[18].position.set(-0.12, 0.02, 0.0);
  bones[10].add(bones[17]);
  bones[17].add(bones[18]);

  const skinned = new THREE.SkinnedMesh(geom, mat);
  skinned.add(bones[0]);
  skinned.bind(new THREE.Skeleton(bones));
  skinned.frustumCulled = false;
  skinned.castShadow = true;
  skinned.receiveShadow = true;

  const size = new THREE.Vector3();
  geom.boundingBox.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  tripoCatScale = 1.24 / maxDim;
  skinned.scale.setScalar(tripoCatScale);

  tripoTriCount = geom.index ? Math.round(geom.index.count / 3) : Math.round(count / 3);
  tripoBoneCount = bones.length;
  tripoBones = bones;

  setupTripoFacialRig(skinned);
  tripoCatRoot.add(skinned);
  tripoCatLoaded = true;
  syncModelVisibility();
}

function syncModelVisibility() {
  const showTripo = modelMode === 'tripo' && !tripoLoadFailed;
  tripoCatRoot.visible = showTripo && tripoCatLoaded;
  cat.catRoot.visible = !showTripo;
}

const gltfLoader = new GLTFLoader();
gltfLoader.load(
  './assets/models/orange_cat_sym_raw.glb',
  (gltf) => {
    try {
      buildAnatomicalQuadCat(gltf);
    } catch (err) {
      console.warn('Failed to build anatomical quad cat:', err);
      tripoLoadFailed = true;
      syncModelVisibility();
    }
  },
  undefined,
  (err) => {
    console.warn('Failed to load Tripo sym GLB:', err);
    tripoLoadFailed = true;
    syncModelVisibility();
  }
);
syncModelVisibility();

// ---------- Lifelike Randomized Behavior Engine ----------
const ACTIONS = [
  { key: 'auto', label: '🎲 隨機自然模式 (Auto)' },
  { key: 'walk', label: '🚶 慢慢行路' },
  { key: 'watch', label: '👀 望魚缸睇魚' },
  { key: 'tap_glass', label: '🐾 拍玻璃逗魚' },
  { key: 'stretch', label: '🧘 伸懶腰' },
  { key: 'jump_off', label: '⬇️ 跳落檯' },
  { key: 'jump_on', label: '⬆️ 跳返上檯' },
  { key: 'dip_paw', label: '💧 輕點水面撈魚' },
];

const DESK_POOL = ['walk', 'watch', 'watch', 'tap_glass', 'stretch', 'dip_paw', 'jump_off'];

let autoMode = !initStateParam;
let currentState = initStateParam || 'watch';
let stateTimer = 5.5;
let stateClock = 0;
let catLocation = 'desk'; // 'desk' | 'floor' | 'perch'
let targetX = 1.5;
let targetZ = 0.3;
let jumpFromY = 0;
let jumpFromX = 1.5;
let jumpFromZ = 0.3;
let jumpProgress = 0;
let jumpPhase = 'none'; // 'prep' | 'air' | 'land'
let dipRippleTimer = 0;
let blinkTimer = 3.0;
let lastBadgeText = '';

const zzzEl = document.getElementById('zzz-bubble');
const statusBadge = document.getElementById('status-badge');

function setStatusBadge(text) {
  if (text === lastBadgeText) return;
  lastBadgeText = text;
  statusBadge.textContent = text;
}

function enterState(newState, { instant = false } = {}) {
  currentState = newState;
  stateClock = 0;
  jumpPhase = 'none';
  jumpProgress = 0;
  dipRippleTimer = 0;

  if (newState === 'walk') {
    if (catLocation !== 'desk') {
      cat.catRoot.position.set(2.2, 0, 0.4);
      catLocation = 'desk';
    }
    targetX = 1.1 + Math.random() * 3.1;
    targetZ = -1.6 + Math.random() * 3.2;
    stateTimer = 4.5 + Math.random() * 3.0;
  } else if (newState === 'watch') {
    catLocation = 'desk';
    targetX = 1.15;
    targetZ = 0.25;
    stateTimer = 5.5 + Math.random() * 3.5;
    if (instant) {
      cat.catRoot.position.set(targetX, 0, targetZ);
      cat.catRoot.rotation.y = -Math.PI * 0.5;
    }
  } else if (newState === 'tap_glass') {
    catLocation = 'desk';
    targetX = 0.36;
    targetZ = 0.25;
    stateTimer = 5.2;
    if (instant) {
      cat.catRoot.position.set(targetX, 0, targetZ);
      cat.catRoot.rotation.y = -Math.PI * 0.5;
    }
  } else if (newState === 'stretch') {
    catLocation = 'desk';
    targetX = 2.0;
    targetZ = 0.35;
    stateTimer = 4.6;
    if (instant) {
      cat.catRoot.position.set(targetX, 0, targetZ);
      cat.catRoot.rotation.y = -Math.PI * 0.38;
    }
  } else if (newState === 'jump_off') {
    catLocation = 'desk';
    jumpPhase = 'prep';
    jumpFromX = cat.catRoot.position.x;
    jumpFromZ = cat.catRoot.position.z;
    jumpFromY = cat.catRoot.position.y;
    targetX = 6.45;
    targetZ = 0.8;
    stateTimer = 4.8;
    if (instant) {
      cat.catRoot.position.set(targetX, -2.06, targetZ);
      catLocation = 'floor';
      jumpPhase = 'land';
    }
  } else if (newState === 'jump_on') {
    if (catLocation === 'desk') {
      cat.catRoot.position.set(6.45, -2.06, 0.8);
      cat.catRoot.rotation.y = -Math.PI * 0.5;
      catLocation = 'floor';
    }
    jumpPhase = 'prep';
    jumpFromX = cat.catRoot.position.x;
    jumpFromZ = cat.catRoot.position.z;
    jumpFromY = cat.catRoot.position.y;
    targetX = 2.8;
    targetZ = 0.4;
    stateTimer = 3.5;
  } else if (newState === 'dip_paw') {
    catLocation = 'perch';
    jumpPhase = instant ? 'rim' : 'hop_up';
    jumpFromX = cat.catRoot.position.x;
    jumpFromZ = cat.catRoot.position.z;
    jumpFromY = cat.catRoot.position.y;
    targetX = 0.32; // perched neatly on step2 just outside tank glass rim (-0.30)
    targetZ = 0.15;
    stateTimer = 6.4;
    if (instant) {
      cat.catRoot.position.set(targetX, 2.81, targetZ);
      cat.catRoot.rotation.y = -Math.PI * 0.5;
      spawnWaterRipple(ripplePool, -0.48, 0.15);
    }
  }

  updateActionButtons();
}

function pickNextAutoState() {
  if (catLocation === 'floor') {
    enterState('jump_on');
    return;
  }
  let next = DESK_POOL[Math.floor(Math.random() * DESK_POOL.length)];
  if (next === currentState) next = 'watch';
  enterState(next);
}

// ---------- Smooth Joint Interpolation Helper ----------
function lerpVal(cur, target, rate) {
  return cur + (target - cur) * Math.min(1, rate);
}

// Target pose variables (reused every frame, zero allocs)
const _pose = {
  bodyY: 0.62,
  bodyRotX: 0,
  bodyRotZ: 0,
  torsoRotX: 0,
  neckRotX: 0,
  neckRotY: 0,
  headRotZ: 0,
  earLRotX: 0.14,
  earRRotX: 0.14,
  flHipX: 0,
  flHipZ: 0,
  flKneeX: 0,
  frHipX: 0,
  frHipZ: 0,
  frKneeX: 0,
  blHipX: 0,
  brHipX: 0,
  blKneeX: 0,
  brKneeX: 0,
  tailPitch: -0.25,
  tailWaveAmp: 0.12,
  tailWaveFreq: 2.2,
  lidScaleY: 0.12,
};

const _targetWorld = new THREE.Vector3();
const _zzzProj = new THREE.Vector3();

function updateTripoMicroAnimations(dt, simT) {
  tripoUniforms.uTime.value = simT;

  // 1. Natural Eye Blinking (smooth close -> brief hold -> smooth open, occasional double-blink)
  if (debugBlinkParam !== null) {
    const val = Number.parseFloat(debugBlinkParam);
    tripoUniforms.uBlink.value = Number.isFinite(val) ? clamp01(val) : 0;
  } else if (!paused) {
    if (tripoBlinkPhase > 0) {
      tripoBlinkPhase += dt;
      const tClose = 0.085;
      const tHold = 0.045;
      const tOpen = 0.135;
      const total = tClose + tHold + tOpen;
      if (tripoBlinkPhase < tClose) {
        const u = tripoBlinkPhase / tClose;
        tripoUniforms.uBlink.value = u * u * (3 - 2 * u);
      } else if (tripoBlinkPhase < tClose + tHold) {
        tripoUniforms.uBlink.value = 1.0;
      } else if (tripoBlinkPhase < total) {
        const u = (tripoBlinkPhase - tClose - tHold) / tOpen;
        tripoUniforms.uBlink.value = 1.0 - u * u * (3 - 2 * u);
      } else {
        tripoUniforms.uBlink.value = 0;
        if (tripoDoubleBlinkQueued) {
          tripoDoubleBlinkQueued = false;
          tripoBlinkPhase = 0.001;
        } else {
          tripoBlinkPhase = 0;
          tripoBlinkTimer = 2.3 + Math.random() * 2.5;
        }
      }
    } else {
      tripoUniforms.uBlink.value = 0;
      tripoBlinkTimer -= dt;
      if (tripoBlinkTimer <= 0) {
        tripoBlinkPhase = 0.001;
        tripoDoubleBlinkQueued = Math.random() < 0.28;
      }
    }
  }

  // 2. Cute Ear Wiggling & Periodic Ear-Twitch
  if (debugEarParam !== null) {
    const ev = Number.parseFloat(debugEarParam);
    const e = Number.isFinite(ev) ? Math.max(-1, Math.min(1, ev)) : 0;
    // Outward cute roll + perked pitch
    tripoUniforms.uEarL.value.set(-0.32 * e, -0.22 * Math.abs(e));
    tripoUniforms.uEarR.value.set(0.28 * e, 0.18 * Math.abs(e));
  } else {
    // Gentle continuous listening sway
    const idleRollL = Math.sin(simT * 1.45) * 0.045;
    const idlePitchL = Math.cos(simT * 1.15) * 0.032;
    const idleRollR = Math.sin(simT * 1.35 + 1.4) * 0.045;
    const idlePitchR = Math.cos(simT * 1.05 + 0.9) * 0.032;

    let flickL = 0;
    let flickR = 0;
    if (!paused) {
      if (tripoEarActive) {
        tripoEarPhase += dt;
        const dur = tripoEarMode === 2 ? 0.56 : 0.38;
        if (tripoEarPhase >= dur) {
          tripoEarActive = false;
          tripoEarTimer = 1.8 + Math.random() * 2.0;
        } else {
          const u = tripoEarPhase / dur;
          if (tripoEarMode === 0) {
            flickL = Math.sin(u * Math.PI * 2) * (1 - u * 0.35) * 0.28;
          } else if (tripoEarMode === 1) {
            flickR = Math.sin(u * Math.PI * 2) * (1 - u * 0.35) * 0.28;
          } else {
            flickL = Math.sin(u * Math.PI * 2.2) * (1 - u * 0.3) * 0.26;
            flickR = Math.sin(Math.max(0, u - 0.14) * Math.PI * 2.2) * (1 - u * 0.3) * 0.26;
          }
        }
      } else {
        tripoEarTimer -= dt;
        if (tripoEarTimer <= 0) {
          tripoEarActive = true;
          tripoEarPhase = 0;
          tripoEarMode = Math.floor(Math.random() * 3);
        }
      }
    }

    tripoUniforms.uEarL.value.set(idleRollL - flickL, idlePitchL - Math.abs(flickL) * 0.65);
    tripoUniforms.uEarR.value.set(idleRollR + flickR, idlePitchR - Math.abs(flickR) * 0.65);
  }
}

const TRIPO_DESK_POOL = ['walk', 'watch', 'watch', 'tap_glass', 'stretch', 'dip_paw', 'jump_off'];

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

function enterTripoState(newState, { instant = false } = {}) {
  tripoState = newState;
  tripoStateClock = 0;
  tripoJumpPhase = 'none';
  tripoJumpProg = 0;
  tripoDipRippleTimer = 0;

  if (newState === 'walk') {
    if (tripoLoc !== 'desk') {
      tripoCatRoot.position.set(2.2, 0, 0.35);
      tripoLoc = 'desk';
    }
    tripoTargetX = 1.25 + Math.random() * 2.75;
    tripoTargetZ = -1.25 + Math.random() * 2.5;
    tripoStateTimer = 4.5 + Math.random() * 3.0;
    if (instant) {
      tripoCatRoot.position.set(2.05, 0, 0.35);
      tripoCatRoot.rotation.y = 0;
    }
  } else if (newState === 'watch') {
    tripoLoc = 'desk';
    tripoTargetX = 1.35;
    tripoTargetZ = 0.25;
    tripoStateTimer = 5.5 + Math.random() * 3.0;
    if (instant) {
      tripoCatRoot.position.set(1.95, 0, 0.35);
      tripoCatRoot.rotation.y = -0.65;
    }
  } else if (newState === 'tap_glass') {
    tripoLoc = 'desk';
    tripoTargetX = 0.34;
    tripoTargetZ = 0.25;
    tripoStateTimer = 5.2;
    if (instant) {
      tripoCatRoot.position.set(tripoTargetX, 0, tripoTargetZ);
      tripoCatRoot.rotation.y = Math.PI;
    }
  } else if (newState === 'stretch') {
    tripoLoc = 'desk';
    tripoTargetX = 2.05;
    tripoTargetZ = 0.35;
    tripoStateTimer = 4.6;
    if (instant) {
      tripoCatRoot.position.set(tripoTargetX, 0, tripoTargetZ);
      tripoCatRoot.rotation.y = 0;
    }
  } else if (newState === 'jump_off') {
    tripoLoc = 'desk';
    tripoJumpPhase = 'prep';
    tripoJumpFromX = tripoCatRoot.position.x;
    tripoJumpFromY = tripoCatRoot.position.y;
    tripoJumpFromZ = tripoCatRoot.position.z;
    tripoTargetX = 6.45;
    tripoTargetZ = 0.8;
    tripoStateTimer = 4.8;
    if (instant) {
      tripoCatRoot.position.set(tripoTargetX, -2.06, tripoTargetZ);
      tripoLoc = 'floor';
      tripoJumpPhase = 'land';
    }
  } else if (newState === 'jump_on') {
    if (tripoLoc === 'desk') {
      tripoCatRoot.position.set(6.45, -2.06, 0.8);
      tripoCatRoot.rotation.y = Math.PI;
      tripoLoc = 'floor';
    }
    tripoJumpPhase = 'prep';
    tripoJumpFromX = tripoCatRoot.position.x;
    tripoJumpFromY = tripoCatRoot.position.y;
    tripoJumpFromZ = tripoCatRoot.position.z;
    tripoTargetX = 2.65;
    tripoTargetZ = 0.35;
    tripoStateTimer = 3.5;
  } else if (newState === 'dip_paw') {
    tripoLoc = 'perch';
    tripoJumpPhase = instant ? 'rim' : 'hop_up';
    tripoJumpFromX = tripoCatRoot.position.x;
    tripoJumpFromY = tripoCatRoot.position.y;
    tripoJumpFromZ = tripoCatRoot.position.z;
    tripoTargetX = -0.02;
    tripoTargetZ = 0.15;
    tripoStateTimer = 6.4;
    if (instant) {
      tripoCatRoot.position.set(tripoTargetX, 2.81, tripoTargetZ);
      tripoCatRoot.rotation.y = Math.PI;
      spawnWaterRipple(ripplePool, -0.46, 0.15);
    }
  }
}

function pickNextTripoAutoState() {
  if (tripoLoc === 'floor') {
    enterTripoState('jump_on');
    return;
  }
  let next = TRIPO_DESK_POOL[Math.floor(Math.random() * TRIPO_DESK_POOL.length)];
  if (next === tripoState) next = 'watch';
  enterTripoState(next);
}

function updateTripoSkeleton(dt, simT) {
  const b = tripoBones;
  if (!b) return;
  const smooth = paused ? 1.0 : Math.min(1, dt * 8.5);
  tripoStateClock += dt;

  if (autoMode && !paused) {
    tripoStateTimer -= dt;
    if (tripoStateTimer <= 0) {
      pickNextTripoAutoState();
    }
  }

  // 19-Bone Anatomical Feline Skeleton
  const root = b[0];
  const spineF = b[1], neck = b[2], head = b[3];
  const flU = b[4], flL = b[5], flP = b[6];
  const frU = b[7], frL = b[8], frP = b[9];
  const spineB = b[10];
  const blU = b[11], blL = b[12], blP = b[13];
  const brU = b[14], brL = b[15], brP = b[16];
  const tail0 = b[17], tail1 = b[18];

  const phi = walkPhaseParam !== null ? Number.parseFloat(walkPhaseParam) * Math.PI * 2 : simT * 5.2;
  let walking = false;
  let rootY = 0.36;
  let rootRotX = 0;
  let rootRotZ = 0;
  let spineFRotY = 0, spineFRotZ = 0;
  let spineBRotY = 0, spineBRotZ = 0;
  let neckRotY = 0, neckRotZ = 0;
  let headRotX = 0, headRotY = 0, headRotZ = 0;
  let flScaleY = 1.0;
  let tailRotY = 0, tailRotZ = 0, tail1RotY = 0;
  let tailAmp = 0.14;
  let tailFreq = 2.2;
  let floorFlattenTarget = 0.0;
  let forceSleepBlink = false;
  let badge = '👀 望魚缸睇魚';

  if (tripoState === 'walk') {
    badge = '🚶 慢慢行路（望正前方・四肢伸展彎曲）';
    walking = true;
    if (walkPhaseParam === null && !paused) {
      const dx = tripoTargetX - tripoCatRoot.position.x;
      const dz = tripoTargetZ - tripoCatRoot.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.16) {
        tripoTargetX = 1.25 + Math.random() * 2.75;
        tripoTargetZ = -1.25 + Math.random() * 2.5;
      } else {
        const yaw = Math.atan2(-dz, dx);
        tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, yaw, dt * 4.5);
        const step = Math.min(dist, 0.72 * dt);
        tripoCatRoot.position.x += (dx / dist) * step;
        tripoCatRoot.position.z += (dz / dist) * step;
      }
    }
    rootY = 0.36 + Math.abs(Math.sin(phi)) * 0.018;
    rootRotX = Math.sin(phi) * 0.035;
    // Straight-ahead natural gaze with gentle walk bob
    neckRotZ = Math.cos(phi * 2) * 0.035;
    headRotZ = Math.cos(phi * 2) * 0.025;
    tailAmp = 0.22;
    tailFreq = 3.2;
  } else if (tripoState === 'watch') {
    badge = '👀 坐喺魚缸邊專心睇魚';
    if (currentFocusKey !== 'face' && !paused) {
      const dx = tripoTargetX - tripoCatRoot.position.x;
      const dz = tripoTargetZ - tripoCatRoot.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.16) {
        walking = true;
        tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, Math.atan2(-dz, dx), dt * 4.5);
        const step = Math.min(dist, 0.65 * dt);
        tripoCatRoot.position.x += (dx / dist) * step;
        tripoCatRoot.position.z += (dz / dist) * step;
      } else {
        const lookYaw = Math.atan2(-(0.15 - tripoCatRoot.position.z), -2.75 - tripoCatRoot.position.x);
        tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, lookYaw, dt * 3.5);
      }
    }
    if (!walking) {
      neckRotY = Math.sin(simT * 1.1) * 0.12;
      headRotY = Math.sin(simT * 1.1) * 0.14;
      headRotZ = Math.sin(simT * 1.4) * 0.05;
      resetLegNeutral(flU, flL, flP, smooth);
      resetLegNeutral(frU, frL, frP, smooth);
      resetLegNeutral(blU, blL, blP, smooth);
      resetLegNeutral(brU, brL, brP, smooth);
    }
  } else if (tripoState === 'tap_glass') {
    badge = '🐾 貼近玻璃輕拍逗魚';
    const dx = tripoTargetX - tripoCatRoot.position.x;
    const dz = tripoTargetZ - tripoCatRoot.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.14 && !paused) {
      walking = true;
      tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, Math.atan2(-dz, dx), dt * 5);
      const step = Math.min(dist, 0.85 * dt);
      tripoCatRoot.position.x += (dx / dist) * step;
      tripoCatRoot.position.z += (dz / dist) * step;
    } else {
      tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, Math.PI, dt * 5 || 1);
      const pat = paused ? 0.85 : Math.sin(simT * 6.5);
      spineFRotZ = 0.16;
      neckRotZ = -0.08;
      flScaleY = 1.04;
      flU.rotation.z = lerpVal(flU.rotation.z, 0.92 + pat * 0.12, smooth);
      flL.rotation.z = lerpVal(flL.rotation.z, -0.10 + pat * 0.14, smooth);
      flP.rotation.z = lerpVal(flP.rotation.z, 0.16, smooth);
      resetLegNeutral(frU, frL, frP, smooth);
      resetLegNeutral(blU, blL, blP, smooth);
      resetLegNeutral(brU, brL, brP, smooth);
      if (!paused && pat > 0.85) {
        miniFish[0].dodgeTimer = 0.8;
      }
      tailAmp = 0.28;
      tailFreq = 4.2;
    }
  } else if (tripoState === 'stretch') {
    badge = '🧘 伸大懶腰（前腳伸直＋翹高PatPat）';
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
  } else if (tripoState === 'jump_off') {
    badge = '⬇️ 蓄力一躍跳落地面貓墊';
    if (tripoJumpPhase === 'prep') {
      tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, 0, dt * 5);
      rootY = 0.28;
      flU.rotation.z = lerpVal(flU.rotation.z, 0.25, smooth);
      frU.rotation.z = lerpVal(frU.rotation.z, 0.25, smooth);
      blU.rotation.z = lerpVal(blU.rotation.z, 0.45, smooth);
      brU.rotation.z = lerpVal(brU.rotation.z, 0.45, smooth);
      blL.rotation.z = lerpVal(blL.rotation.z, -0.75, smooth);
      brL.rotation.z = lerpVal(brL.rotation.z, -0.75, smooth);
      if (tripoStateClock > 0.6 && !paused) {
        tripoJumpPhase = 'air';
        tripoJumpProg = 0;
        tripoJumpFromX = tripoCatRoot.position.x;
        tripoJumpFromY = tripoCatRoot.position.y;
        tripoJumpFromZ = tripoCatRoot.position.z;
      }
    } else if (tripoJumpPhase === 'air') {
      tripoJumpProg = Math.min(1, tripoJumpProg + dt * 1.45);
      const u = tripoJumpProg;
      tripoCatRoot.position.x = THREE.MathUtils.lerp(tripoJumpFromX, tripoTargetX, u);
      tripoCatRoot.position.z = THREE.MathUtils.lerp(tripoJumpFromZ, tripoTargetZ, u);
      tripoCatRoot.position.y = THREE.MathUtils.lerp(tripoJumpFromY, -2.06, u) + Math.sin(u * Math.PI) * 1.45;
      rootRotZ = u < 0.45 ? 0.28 : -0.32;
      flU.rotation.z = lerpVal(flU.rotation.z, 0.72, smooth);
      frU.rotation.z = lerpVal(frU.rotation.z, 0.72, smooth);
      blU.rotation.z = lerpVal(blU.rotation.z, -0.68, smooth);
      brU.rotation.z = lerpVal(brU.rotation.z, -0.68, smooth);
      if (tripoJumpProg >= 1) {
        tripoJumpPhase = 'land';
        tripoLoc = 'floor';
      }
    } else {
      resetLegNeutral(flU, flL, flP, smooth);
      resetLegNeutral(frU, frL, frP, smooth);
      resetLegNeutral(blU, blL, blP, smooth);
      resetLegNeutral(brU, brL, brP, smooth);
    }
  } else if (tripoState === 'jump_on') {
    badge = '⬆️ 跳返上檯面';
    if (tripoJumpPhase === 'prep') {
      tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, Math.PI, dt * 6);
      rootY = 0.28;
      neckRotZ = 0.22;
      headRotZ = 0.16;
      if (tripoStateClock > 0.55 && !paused) {
        tripoJumpPhase = 'air';
        tripoJumpProg = 0;
        tripoJumpFromX = tripoCatRoot.position.x;
        tripoJumpFromY = tripoCatRoot.position.y;
        tripoJumpFromZ = tripoCatRoot.position.z;
      }
    } else if (tripoJumpPhase === 'air') {
      tripoJumpProg = Math.min(1, tripoJumpProg + dt * 1.5);
      const u = tripoJumpProg;
      tripoCatRoot.position.x = THREE.MathUtils.lerp(tripoJumpFromX, tripoTargetX, u);
      tripoCatRoot.position.z = THREE.MathUtils.lerp(tripoJumpFromZ, tripoTargetZ, u);
      tripoCatRoot.position.y = THREE.MathUtils.lerp(tripoJumpFromY, 0, u) + Math.sin(u * Math.PI) * 1.65;
      rootRotZ = u < 0.5 ? 0.34 : -0.22;
      flU.rotation.z = lerpVal(flU.rotation.z, 0.75, smooth);
      frU.rotation.z = lerpVal(frU.rotation.z, 0.75, smooth);
      blU.rotation.z = lerpVal(blU.rotation.z, -0.65, smooth);
      brU.rotation.z = lerpVal(brU.rotation.z, -0.65, smooth);
      if (tripoJumpProg >= 1) {
        tripoJumpPhase = 'land';
        tripoLoc = 'desk';
      }
    } else {
      resetLegNeutral(flU, flL, flP, smooth);
      resetLegNeutral(frU, frL, frP, smooth);
      resetLegNeutral(blU, blL, blP, smooth);
      resetLegNeutral(brU, brL, brP, smooth);
    }
  } else if (tripoState === 'dip_paw') {
    badge = '💧 缸頂伸爪輕點水面撈魚（唔會伸太深）';
    if (tripoJumpPhase === 'hop_up') {
      tripoJumpProg = Math.min(1, tripoJumpProg + dt * 1.6);
      const u = tripoJumpProg;
      tripoCatRoot.rotation.y = lerpAngle(tripoCatRoot.rotation.y, Math.PI, dt * 6);
      tripoCatRoot.position.x = THREE.MathUtils.lerp(tripoJumpFromX, tripoTargetX, u);
      tripoCatRoot.position.z = THREE.MathUtils.lerp(tripoJumpFromZ, tripoTargetZ, u);
      tripoCatRoot.position.y = THREE.MathUtils.lerp(tripoJumpFromY, 2.81, u) + Math.sin(u * Math.PI) * 0.9;
      rootRotZ = 0.25;
      if (tripoJumpProg >= 1) {
        tripoJumpPhase = 'rim';
        tripoLoc = 'perch';
      }
    } else {
      spineFRotZ = -0.26;
      neckRotZ = -0.22;
      headRotZ = -0.14;
      flScaleY = 1.24;
      const cycle = paused ? 1.2 : (tripoStateClock % 3.2);
      if (cycle < 2.1) {
        const dip = Math.sin(Math.min(1, cycle / 1.4) * Math.PI * 0.5);
        flU.rotation.z = lerpVal(flU.rotation.z, 0.55 + dip * 0.42, smooth);
        flL.rotation.z = lerpVal(flL.rotation.z, -0.20 + dip * 0.14, smooth);
        if (!paused) {
          tripoDipRippleTimer -= dt;
          if (dip > 0.7 && tripoDipRippleTimer <= 0) {
            tripoDipRippleTimer = 0.55;
            spawnWaterRipple(ripplePool, -0.46, 0.15);
            miniFish[0].dodgeTimer = 1.4;
          }
        }
      } else {
        flU.rotation.z = lerpVal(flU.rotation.z, 0.85, smooth);
        flL.rotation.z = lerpVal(flL.rotation.z, -0.55 + Math.sin(simT * 28) * 0.18, smooth);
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

  const tw = Math.sin(simT * tailFreq) * tailAmp;
  tail0.rotation.x = tw;
  tail0.rotation.y = lerpVal(tail0.rotation.y, tailRotY, smooth);
  tail0.rotation.z = lerpVal(tail0.rotation.z, tailRotZ, smooth);
  tail1.rotation.x = tw * 0.85;
  tail1.rotation.y = lerpVal(tail1.rotation.y, tail1RotY, smooth);

  updateTripoMicroAnimations(dt, simT);
  zzzEl.style.opacity = '0';

  setStatusBadge(
    `✨ Tripo AI 橘貓（${tripoBoneCount} 骨四足骨架）｜${autoMode ? '🎲 自動｜' : ''}${badge}｜約 ${tripoTriCount.toLocaleString()} 三角面`
  );
}

function updateCat(dt, simT) {
  if (modelMode === 'tripo') {
    if (tripoCatLoaded) {
      updateTripoSkeleton(dt, simT);
      return;
    }
    zzzEl.style.opacity = '0';
    if (tripoLoadFailed) {
      setStatusBadge('⚠️ Tripo 模型載入失敗（已降級至舊程序貓）');
    } else {
      setStatusBadge('⏳ 正在載入 Tripo AI 橘貓四足骨架模型...');
    }
  }

  stateClock += dt;
  const smooth = paused ? 1.0 : Math.min(1, dt * 7.5);

  if (autoMode && !paused) {
    stateTimer -= dt;
    if (stateTimer <= 0) {
      pickNextAutoState();
    }
  }

  // Defaults = calm standing pose
  _pose.bodyY = 0.62;
  _pose.bodyRotX = 0;
  _pose.bodyRotZ = 0;
  _pose.torsoRotX = 0;
  _pose.neckRotX = 0;
  _pose.neckRotY = 0;
  _pose.headRotZ = 0;
  _pose.earLRotX = 0.14;
  _pose.earRRotX = 0.14;
  _pose.flHipX = 0; _pose.flHipZ = 0; _pose.flKneeX = 0;
  _pose.frHipX = 0; _pose.frHipZ = 0; _pose.frKneeX = 0;
  _pose.blHipX = 0; _pose.blKneeX = 0;
  _pose.brHipX = 0; _pose.brKneeX = 0;
  _pose.tailPitch = -0.22;
  _pose.tailWaveAmp = 0.12;
  _pose.tailWaveFreq = 2.0;
  _pose.lidScaleY = 0.12;

  // Periodic natural blink
  blinkTimer -= dt;
  if (blinkTimer <= 0) {
    if (blinkTimer > -0.14) _pose.lidScaleY = 0.98;
    else blinkTimer = 2.6 + Math.random() * 2.8;
  }

  // Track live fish #0 head direction
  const f0 = miniFish[0].group.position;

  if (currentState === 'walk') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '🚶 慢慢喺檯面散步');
    const dx = targetX - cat.catRoot.position.x;
    const dz = targetZ - cat.catRoot.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08 && !paused) {
      const desiredYaw = Math.atan2(dx, dz);
      cat.catRoot.rotation.y = lerpAngle(cat.catRoot.rotation.y, desiredYaw, dt * 4.5);
      const step = Math.min(dist, 0.85 * dt);
      cat.catRoot.position.x += (dx / dist) * step;
      cat.catRoot.position.z += (dz / dist) * step;

      // Smooth diagonal feline walk gait
      const g = simT * 4.2;
      _pose.flHipX = Math.sin(g) * 0.34;
      _pose.flKneeX = Math.max(0, -Math.cos(g)) * 0.42;
      _pose.brHipX = Math.sin(g) * 0.34;
      _pose.brKneeX = Math.max(0, -Math.cos(g)) * 0.38;

      _pose.frHipX = Math.sin(g + Math.PI) * 0.34;
      _pose.frKneeX = Math.max(0, -Math.cos(g + Math.PI)) * 0.42;
      _pose.blHipX = Math.sin(g + Math.PI) * 0.34;
      _pose.blKneeX = Math.max(0, -Math.cos(g + Math.PI)) * 0.38;

      _pose.bodyY = 0.62 + Math.abs(Math.sin(g)) * 0.025;
      _pose.tailPitch = -0.3;
      _pose.tailWaveAmp = 0.16;
    } else if (!paused) {
      targetX = 1.1 + Math.random() * 3.1;
      targetZ = -1.6 + Math.random() * 3.2;
    }
  } else if (currentState === 'watch') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '👀 坐喺魚缸邊專心睇魚');
    moveCatToward(targetX, targetZ, -Math.PI * 0.5, dt, simT, _pose);
    const atSpot = Math.hypot(targetX - cat.catRoot.position.x, targetZ - cat.catRoot.position.z) < 0.15;
    if (atSpot || paused) {
      applySittingPose(_pose);
      // Track swimming fish smoothly with head & ear twitches
      const lookYaw = Math.atan2(f0.x - cat.catRoot.position.x, f0.z - cat.catRoot.position.z) - cat.catRoot.rotation.y;
      _pose.neckRotY = THREE.MathUtils.clamp(lookYaw, -0.55, 0.55);
      _pose.neckRotX = THREE.MathUtils.clamp(-(f0.y - 1.15) * 0.25, -0.25, 0.25);
      _pose.headRotZ = Math.sin(simT * 0.9) * 0.1;
      _pose.earLRotX = 0.1 + Math.max(0, Math.sin(simT * 2.8)) * 0.12;
      _pose.tailPitch = 0.16; // tail rests gracefully curled back on desk
      _pose.tailWaveAmp = 0.18;
      _pose.tailWaveFreq = 2.6;
    }
  } else if (currentState === 'tap_glass') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '🐾 舉手仔輕拍魚缸玻璃逗魚');
    moveCatToward(targetX, targetZ, -Math.PI * 0.5, dt, simT, _pose);
    const atSpot = Math.hypot(targetX - cat.catRoot.position.x, targetZ - cat.catRoot.position.z) < 0.15;
    if (atSpot || paused) {
      applySittingPose(_pose);
      _pose.neckRotX = -0.1;
      _pose.headRotZ = 0.16;
      const pat = Math.sin(simT * 6.0);
      _pose.flHipX = -1.25 + pat * 0.24; // raised front-left paw tapping the glass!
      _pose.flKneeX = 0.42;
      _pose.flHipZ = -0.12;
      _pose.tailPitch = 0.12;
      _pose.tailWaveAmp = 0.24;
      _pose.tailWaveFreq = 3.5;
    }
  } else if (currentState === 'stretch') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '🧘 趴低前腳＋蹺高屁股伸懶腰');
    // Classic bow-stretch: chest dips low, hips high, front paws extended forward, happy squint!
    _pose.bodyY = 0.54;
    _pose.bodyRotX = 0.26;
    _pose.torsoRotX = 0.24;
    _pose.neckRotX = -0.34;
    _pose.flHipX = -1.05;
    _pose.frHipX = -1.05;
    _pose.flKneeX = 0.22;
    _pose.frKneeX = 0.22;
    _pose.blHipX = 0.2;
    _pose.brHipX = 0.2;
    _pose.blKneeX = 0.12;
    _pose.brKneeX = 0.12;
    _pose.tailPitch = -0.52; // tail points straight up happily!
    _pose.tailWaveAmp = 0.07;
    _pose.tailWaveFreq = 5.5;
    _pose.lidScaleY = 0.72; // happy squint ^_^
  } else if (currentState === 'jump_off') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '⬇️ 蓄力一躍跳落地面貓墊');
    if (jumpPhase === 'prep') {
      cat.catRoot.rotation.y = lerpAngle(cat.catRoot.rotation.y, Math.PI * 0.5, dt * 5);
      // Butt wiggle anticipation crouch!
      _pose.bodyY = 0.44;
      _pose.bodyRotX = -0.12;
      _pose.flHipX = -0.35; _pose.frHipX = -0.35;
      _pose.flKneeX = 0.65; _pose.frKneeX = 0.65;
      _pose.blHipX = -0.75; _pose.brHipX = -0.75;
      _pose.blKneeX = 1.25; _pose.brKneeX = 1.25;
      cat.catRoot.position.z += Math.sin(stateClock * 24) * 0.004;
      if (stateClock > 0.65 && !paused) {
        jumpPhase = 'air';
        jumpProgress = 0;
        jumpFromX = cat.catRoot.position.x;
        jumpFromZ = cat.catRoot.position.z;
        jumpFromY = cat.catRoot.position.y;
      }
    } else if (jumpPhase === 'air') {
      jumpProgress = Math.min(1, jumpProgress + dt * 1.45);
      const u = jumpProgress;
      cat.catRoot.position.x = THREE.MathUtils.lerp(jumpFromX, targetX, u);
      cat.catRoot.position.z = THREE.MathUtils.lerp(jumpFromZ, targetZ, u);
      const baseLine = THREE.MathUtils.lerp(jumpFromY, -2.06, u);
      cat.catRoot.position.y = baseLine + Math.sin(u * Math.PI) * 1.45; // smooth parabolic arc!
      _pose.bodyRotX = u < 0.45 ? -0.35 : 0.38;
      _pose.flHipX = -0.85; _pose.frHipX = -0.85;
      _pose.blHipX = 0.65; _pose.brHipX = 0.65;
      _pose.tailPitch = -0.45;
      if (jumpProgress >= 1) {
        jumpPhase = 'land';
        catLocation = 'floor';
      }
    } else {
      applySittingPose(_pose);
      _pose.tailPitch = 0.16;
    }
  } else if (currentState === 'jump_on') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '⬆️ 跳返上檯面');
    if (jumpPhase === 'prep') {
      cat.catRoot.rotation.y = lerpAngle(cat.catRoot.rotation.y, -Math.PI * 0.5, dt * 6);
      _pose.bodyY = 0.44;
      _pose.neckRotX = -0.38; // looking up at tabletop!
      _pose.flHipX = -0.35; _pose.frHipX = -0.35;
      _pose.blHipX = -0.8; _pose.brHipX = -0.8;
      _pose.blKneeX = 1.3; _pose.brKneeX = 1.3;
      if (stateClock > 0.55 && !paused) {
        jumpPhase = 'air';
        jumpProgress = 0;
        jumpFromX = cat.catRoot.position.x;
        jumpFromZ = cat.catRoot.position.z;
        jumpFromY = cat.catRoot.position.y;
      }
    } else if (jumpPhase === 'air') {
      jumpProgress = Math.min(1, jumpProgress + dt * 1.5);
      const u = jumpProgress;
      cat.catRoot.position.x = THREE.MathUtils.lerp(jumpFromX, targetX, u);
      cat.catRoot.position.z = THREE.MathUtils.lerp(jumpFromZ, targetZ, u);
      const baseLine = THREE.MathUtils.lerp(jumpFromY, 0, u);
      cat.catRoot.position.y = baseLine + Math.sin(u * Math.PI) * 1.65;
      _pose.bodyRotX = u < 0.5 ? -0.42 : 0.25;
      _pose.flHipX = -0.85; _pose.frHipX = -0.85;
      _pose.blHipX = 0.6; _pose.brHipX = 0.6;
      if (jumpProgress >= 1) {
        jumpPhase = 'land';
        catLocation = 'desk';
      }
    }
  } else if (currentState === 'dip_paw') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '💧 跳上側架輕輕點水撈魚（唔會伸太深）');
    if (jumpPhase === 'hop_up') {
      jumpProgress = Math.min(1, jumpProgress + dt * 1.6);
      const u = jumpProgress;
      cat.catRoot.rotation.y = lerpAngle(cat.catRoot.rotation.y, -Math.PI * 0.5, dt * 6);
      cat.catRoot.position.x = THREE.MathUtils.lerp(jumpFromX, targetX, u);
      cat.catRoot.position.z = THREE.MathUtils.lerp(jumpFromZ, targetZ, u);
      cat.catRoot.position.y = THREE.MathUtils.lerp(jumpFromY, 2.81, u) + Math.sin(u * Math.PI) * 0.9;
      _pose.bodyRotX = -0.3;
      if (jumpProgress >= 1) {
        jumpPhase = 'rim';
        catLocation = 'perch';
      }
    } else {
      // Sitting on perch beside rim looking down; reaches ONE paw only ~0.16 units into surface water!
      applySittingPose(_pose);
      _pose.bodyRotX = 0.14; // gentle lean over rim
      _pose.neckRotX = 0.38; // gazing gently into top water
      const cycle = paused ? 1.2 : (stateClock % 3.2);
      if (cycle < 2.1) {
        // Gentle dip right to top water surface (y ~ 2.74, shallow!)
        const dip = Math.sin(Math.min(1, cycle / 1.4) * Math.PI * 0.5);
        _pose.flHipX = -0.65 - dip * 0.52;
        _pose.flKneeX = 0.35 - dip * 0.15;
        if (!paused) {
          dipRippleTimer -= dt;
          if (dip > 0.7 && dipRippleTimer <= 0) {
            dipRippleTimer = 0.55;
            spawnWaterRipple(ripplePool, -0.48, 0.15);
            miniFish[0].dodgeTimer = 1.4; // fish gently glides aside without panic
          }
        }
      } else {
        // Playful wet-paw flick shake!
        _pose.flHipX = -1.25;
        _pose.flKneeX = 0.65;
        _pose.flHipZ = Math.sin(simT * 34) * 0.28;
      }
      _pose.tailPitch = -0.25;
      _pose.tailWaveAmp = 0.22;
      _pose.tailWaveFreq = 3.2;
    }
  }

  // Apply smoothed joint transforms (zero memory allocations)
  cat.bodyPivot.position.y = lerpVal(cat.bodyPivot.position.y, _pose.bodyY, smooth);
  cat.bodyPivot.rotation.x = lerpVal(cat.bodyPivot.rotation.x, _pose.bodyRotX, smooth);
  cat.bodyPivot.rotation.z = lerpVal(cat.bodyPivot.rotation.z, _pose.bodyRotZ, smooth);
  cat.frontTorsoPivot.rotation.x = lerpVal(cat.frontTorsoPivot.rotation.x, _pose.torsoRotX, smooth);

  cat.neckPivot.rotation.x = lerpVal(cat.neckPivot.rotation.x, _pose.neckRotX, smooth);
  cat.neckPivot.rotation.y = lerpVal(cat.neckPivot.rotation.y, _pose.neckRotY, smooth);
  cat.headGroup.rotation.z = lerpVal(cat.headGroup.rotation.z, _pose.headRotZ, smooth);

  cat.leftEarPivot.rotation.x = lerpVal(cat.leftEarPivot.rotation.x, _pose.earLRotX, smooth);
  cat.rightEarPivot.rotation.x = lerpVal(cat.rightEarPivot.rotation.x, _pose.earRRotX, smooth);

  cat.legFL.hip.rotation.x = lerpVal(cat.legFL.hip.rotation.x, _pose.flHipX, smooth);
  cat.legFL.hip.rotation.z = lerpVal(cat.legFL.hip.rotation.z, _pose.flHipZ, smooth);
  cat.legFL.knee.rotation.x = lerpVal(cat.legFL.knee.rotation.x, _pose.flKneeX, smooth);

  cat.legFR.hip.rotation.x = lerpVal(cat.legFR.hip.rotation.x, _pose.frHipX, smooth);
  cat.legFR.hip.rotation.z = lerpVal(cat.legFR.hip.rotation.z, _pose.frHipZ, smooth);
  cat.legFR.knee.rotation.x = lerpVal(cat.legFR.knee.rotation.x, _pose.frKneeX, smooth);

  cat.legBL.hip.rotation.x = lerpVal(cat.legBL.hip.rotation.x, _pose.blHipX, smooth);
  cat.legBL.knee.rotation.x = lerpVal(cat.legBL.knee.rotation.x, _pose.blKneeX, smooth);

  cat.legBR.hip.rotation.x = lerpVal(cat.legBR.hip.rotation.x, _pose.brHipX, smooth);
  cat.legBR.knee.rotation.x = lerpVal(cat.legBR.knee.rotation.x, _pose.brKneeX, smooth);

  for (let i = 0; i < cat.eyelids.length; i++) {
    cat.eyelids[i].topLid.scale.y = lerpVal(cat.eyelids[i].topLid.scale.y, _pose.lidScaleY, Math.min(1, dt * 16 || 1));
  }

  // 5-segment sinuous wave tail
  for (let i = 0; i < cat.tailSegs.length; i++) {
    const seg = cat.tailSegs[i];
    const baseP = i === 0 ? _pose.tailPitch : _pose.tailPitch * 0.55;
    seg.rotation.x = lerpVal(seg.rotation.x, baseP, smooth);
    seg.rotation.y = Math.sin(simT * _pose.tailWaveFreq - i * 0.65) * _pose.tailWaveAmp;
  }

  // Hide Zzz bubble
  zzzEl.style.opacity = '0';
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

function moveCatToward(tx, tz, finalYaw, dt, simT, pose) {
  const dx = tx - cat.catRoot.position.x;
  const dz = tz - cat.catRoot.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.14 && !paused) {
    const yaw = Math.atan2(dx, dz);
    cat.catRoot.rotation.y = lerpAngle(cat.catRoot.rotation.y, yaw, dt * 6);
    const step = Math.min(dist, 1.35 * dt);
    cat.catRoot.position.x += (dx / dist) * step;
    cat.catRoot.position.z += (dz / dist) * step;
    const g = simT * 5.2;
    pose.flHipX = Math.sin(g) * 0.34;
    pose.frHipX = Math.sin(g + Math.PI) * 0.34;
    pose.blHipX = Math.sin(g + Math.PI) * 0.34;
    pose.brHipX = Math.sin(g) * 0.34;
  } else {
    cat.catRoot.rotation.y = lerpAngle(cat.catRoot.rotation.y, finalYaw, dt * 6 || 1);
  }
}

function applySittingPose(pose) {
  pose.bodyY = 0.44;
  pose.bodyRotX = -0.38;
  pose.torsoRotX = 0.08;
  pose.flHipX = 0.38;
  pose.frHipX = 0.38;
  pose.flKneeX = -0.05;
  pose.frKneeX = -0.05;
  pose.blHipX = -1.12;
  pose.brHipX = -1.12;
  pose.blKneeX = 1.65;
  pose.brKneeX = 1.65;
}

// ---------- UI Controls & Camera Presets ----------
const FOCUS = {
  all: { pos: [3.2, 3.0, 9.6], target: [0.6, 0.8, 0.2] },
  face: { pos: [-0.05, 1.02, 1.72], target: [1.0, 0.68, 0.22] },
  faceTripo: { pos: [3.15, 0.92, 1.45], target: [2.15, 0.56, 0.28] },
  side: { pos: [2.05, 0.72, 2.55], target: [2.05, 0.38, 0.35] },
  legsFront: { pos: [3.25, 0.42, 1.35], target: [2.10, 0.24, 0.35] },
  legsRear: { pos: [0.95, 0.42, 1.45], target: [2.00, 0.24, 0.35] },
  glass: { pos: [0.35, 0.95, 2.15], target: [-0.05, 0.45, 0.25] },
  sleep: { pos: [2.45, 0.78, 2.25], target: [2.35, 0.25, 0.35] },
  rim: { pos: [-0.95, 3.9, 2.35], target: [0.05, 3.05, 0.15] },
};

const desiredCamPos = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
let camLerping = false;
let currentFocusKey = initFocusParam;

function setFocus(key, instant = false) {
  currentFocusKey = key;
  const resolvedKey = key === 'face' && modelMode === 'tripo' ? 'faceTripo' : key;
  const f = FOCUS[resolvedKey] || FOCUS.all;
  desiredCamPos.set(...f.pos);
  desiredTarget.set(...f.target);
  if (instant) {
    camera.position.copy(desiredCamPos);
    controls.target.copy(desiredTarget);
    controls.update();
    camLerping = false;
  } else {
    camLerping = true;
  }
  document.getElementById('btn-cam-all').classList.toggle('active', key === 'all');
  document.getElementById('btn-cam-face').classList.toggle('active', key === 'face');
  document.getElementById('btn-cam-rim').classList.toggle('active', key === 'rim');
}

const actionHost = document.getElementById('action-buttons');
const actionBtns = {};
ACTIONS.forEach((a) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pill';
  btn.textContent = a.label;
  btn.addEventListener('click', () => {
    if (a.key === 'auto') {
      autoMode = true;
      pickNextTripoAutoState();
      pickNextAutoState();
    } else {
      autoMode = false;
      enterTripoState(a.key);
      enterState(a.key);
    }
    updateActionButtons();
  });
  actionHost.appendChild(btn);
  actionBtns[a.key] = btn;
});

function updateActionButtons() {
  Object.entries(actionBtns).forEach(([k, btn]) => {
    const active = k === 'auto' ? autoMode : !autoMode && currentState === k;
    btn.classList.toggle('active', active);
  });
}

controls.addEventListener('start', () => { camLerping = false; });
document.getElementById('btn-cam-all').addEventListener('click', () => setFocus('all'));
document.getElementById('btn-cam-face').addEventListener('click', () => setFocus('face'));
document.getElementById('btn-cam-rim').addEventListener('click', () => setFocus('rim'));

const modelModeBtn = document.getElementById('btn-model-mode');
function syncModelModeBtn() {
  if (!modelModeBtn) return;
  const isTripo = modelMode === 'tripo';
  modelModeBtn.textContent = isTripo ? '✨ Tripo AI 橘貓（點按切換舊版）' : '🧱 舊程序幾何貓（點按切換 Tripo）';
  modelModeBtn.classList.toggle('active', isTripo);
}
syncModelModeBtn();
if (modelModeBtn) {
  modelModeBtn.addEventListener('click', () => {
    modelMode = modelMode === 'tripo' ? 'old' : 'tripo';
    syncModelVisibility();
    syncModelModeBtn();
    if (currentFocusKey === 'face') {
      setFocus('face');
    }
  });
}

const testBlinkBtn = document.getElementById('btn-test-blink');
if (testBlinkBtn) {
  testBlinkBtn.addEventListener('click', () => {
    if (modelMode !== 'tripo') {
      modelMode = 'tripo';
      syncModelVisibility();
      syncModelModeBtn();
    }
    tripoBlinkPhase = 0.001;
    tripoDoubleBlinkQueued = true;
  });
}

const testEarBtn = document.getElementById('btn-test-ear');
if (testEarBtn) {
  testEarBtn.addEventListener('click', () => {
    if (modelMode !== 'tripo') {
      modelMode = 'tripo';
      syncModelVisibility();
      syncModelModeBtn();
    }
    tripoEarActive = true;
    tripoEarPhase = 0;
    tripoEarMode = 2;
  });
}

const pauseBtn = document.getElementById('btn-pause');
pauseBtn.textContent = paused ? '播放' : '暫停';
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.textContent = paused ? '播放' : '暫停';
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initialize starting pose & camera
enterState(currentState, { instant: true });
enterTripoState(tripoState, { instant: true });
setFocus(initFocusParam, true);
updateActionButtons();

// ---------- Main Loop (Zero Per-Frame Allocations) ----------
const clock = new THREE.Clock();
let simTime = 1.4;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) simTime += dt;

  if (camLerping) {
    camera.position.lerp(desiredCamPos, 0.1);
    controls.target.lerp(desiredTarget, 0.1);
    if (camera.position.distanceToSquared(desiredCamPos) < 0.001) {
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredTarget);
      camLerping = false;
    }
  }
  controls.update();

  // Animate mini aquarium fish
  for (let i = 0; i < miniFish.length; i++) {
    const f = miniFish[i];
    if (f.dodgeTimer > 0 && !paused) f.dodgeTimer = Math.max(0, f.dodgeTimer - dt);
    const t = simTime * (1.2 + i * 0.3) + f.phase;
    const dodgeOffset = f.dodgeTimer > 0 ? -0.65 * Math.sin((f.dodgeTimer / 1.4) * Math.PI) : 0;
    const nx = -2.65 + Math.cos(t) * 1.45 + dodgeOffset;
    const nz = Math.sin(t * 0.85) * 1.1;
    const ny = f.startY + Math.sin(t * 1.5) * 0.25;
    _targetWorld.set(nx, ny, nz);
    f.group.lookAt(_targetWorld);
    f.group.position.copy(_targetWorld);
    f.tail.rotation.y = Math.sin(simTime * 8 + f.phase) * 0.35;
  }

  // Animate water ripple rings
  for (let i = 0; i < ripplePool.length; i++) {
    const rp = ripplePool[i];
    if (!rp.active) continue;
    if (!paused) rp.life += dt;
    const u = Math.min(1, rp.life / rp.maxLife);
    rp.mesh.scale.setScalar(1 + u * 5.2);
    rp.mat.opacity = 0.85 * (1 - u);
    if (rp.life >= rp.maxLife) {
      rp.active = false;
      rp.mesh.visible = false;
    }
  }

  updateCat(paused ? 0 : dt, simTime);
  renderer.render(scene, camera);
}

animate();
