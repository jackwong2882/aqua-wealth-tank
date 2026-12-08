import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// ---------- URL Params (for automated verification shots & clean captures) ----------
const params = new URLSearchParams(window.location.search);
const initStateParam = params.get('state') || '';
const initFocusParam = params.get('focus') || 'all';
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

// ---------- Lifelike Randomized Behavior Engine ----------
const ACTIONS = [
  { key: 'auto', label: '🎲 隨機自然模式 (Auto)' },
  { key: 'walk', label: '🚶 慢慢行路' },
  { key: 'watch', label: '👀 望魚缸睇魚' },
  { key: 'tap_glass', label: '🐾 拍玻璃逗魚' },
  { key: 'stretch', label: '🧘 伸懶腰' },
  { key: 'sleep_belly', label: '😴 反肚皮瞓覺' },
  { key: 'jump_off', label: '⬇️ 跳落檯' },
  { key: 'jump_on', label: '⬆️ 跳返上檯' },
  { key: 'dip_paw', label: '💧 輕點水面撈魚' },
];

const DESK_POOL = ['walk', 'watch', 'watch', 'tap_glass', 'stretch', 'sleep_belly', 'dip_paw', 'jump_off'];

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
  } else if (newState === 'sleep_belly') {
    catLocation = 'desk';
    targetX = 2.55;
    targetZ = 0.35;
    stateTimer = 7.5 + Math.random() * 3.0;
    if (instant) {
      cat.catRoot.position.set(targetX, 0, targetZ);
      cat.catRoot.rotation.y = -Math.PI * 0.25;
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

function updateCat(dt, simT) {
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
  } else if (currentState === 'sleep_belly') {
    setStatusBadge((autoMode ? '🎲 自動｜' : '') + '😴 反肚皮晒太陽瞓覺（露白肚＋粉紅肉球）');
    // Belly-up curl on desk with rhythmic breathing!
    _pose.bodyY = 0.34 + Math.sin(simT * 1.6) * 0.012;
    _pose.bodyRotZ = Math.PI * 0.94;
    _pose.bodyRotX = 0.08;
    _pose.torsoRotX = 0.1;
    _pose.neckRotX = -0.18;
    _pose.headRotZ = 0.22;
    _pose.flHipX = -0.55;
    _pose.flKneeX = 1.15;
    _pose.frHipX = -0.7;
    _pose.frKneeX = 1.25;
    _pose.blHipX = -0.82;
    _pose.blKneeX = 1.05;
    _pose.brHipX = -0.75;
    _pose.brKneeX = 1.1;
    _pose.tailPitch = 0.24;
    _pose.tailWaveAmp = 0.05;
    _pose.tailWaveFreq = 1.0;
    _pose.lidScaleY = 0.98; // peacefully closed!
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

  // Zzz floating bubble position when belly-sleeping
  if (currentState === 'sleep_belly') {
    cat.headGroup.getWorldPosition(_zzzProj);
    _zzzProj.y += 0.55 + Math.sin(simT * 2.0) * 0.08;
    _zzzProj.project(camera);
    const sx = (_zzzProj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-_zzzProj.y * 0.5 + 0.5) * window.innerHeight;
    zzzEl.style.left = Math.round(sx) + 'px';
    zzzEl.style.top = Math.round(sy) + 'px';
    zzzEl.style.opacity = '1';
  } else {
    zzzEl.style.opacity = '0';
  }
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
  rim: { pos: [-0.95, 3.9, 2.35], target: [0.05, 3.05, 0.15] },
};

const desiredCamPos = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
let camLerping = false;

function setFocus(key, instant = false) {
  const f = FOCUS[key] || FOCUS.all;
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
      pickNextAutoState();
    } else {
      autoMode = false;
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
