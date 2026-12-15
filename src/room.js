import * as THREE from 'three';
import { RoomOrangeCat } from './cat.js';

const ROOM_LIGHT_PALETTES = {
  daylight: {
    wall: 0xf4ece0,
    trim: 0xfafcff,
    curtain: 0xfffdf8,
    skyTop: '#4ec0ff',
    skyMid: '#9fe2ff',
    skyBot: '#dcf6ff',
    mountain: '#6ea6b8',
    skylineBase: '#87acc4',
    skylineAccent: '#d6f2ff',
    seaTop: '#1d94d4',
    seaBot: '#0f6ba8',
    isNight: false,
  },
  sunset: {
    wall: 0xeed4c2,
    trim: 0xfff3e8,
    curtain: 0xffe4cf,
    skyTop: '#6c5fb8',
    skyMid: '#ff9068',
    skyBot: '#ffe29c',
    mountain: '#6c587a',
    skylineBase: '#4b3f63',
    skylineAccent: '#ffc97a',
    seaTop: '#4c659c',
    seaBot: '#293e6e',
    isNight: false,
  },
  abyss: {
    wall: 0x354259,
    trim: 0x8ea4c8,
    curtain: 0xb7c9e6,
    skyTop: '#061124',
    skyMid: '#0e2447',
    skyBot: '#183663',
    mountain: '#101f38',
    skylineBase: '#12223d',
    skylineAccent: '#67f2ff',
    seaTop: '#092242',
    seaBot: '#05152b',
    isNight: true,
  },
};

/**
 * Builds a cozy IFC 81/F high-rise apartment room around the aquarium overlooking
 * Hong Kong's Victoria Harbour in daytime, complete with Kowloon skyline (ICC & Lion Rock),
 * sparkling harbour water, 5 moving 3D ships, drifting clouds, and breezy curtains.
 */
export class CozyRoomBackdrop {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.graphicsQuality = 'high';
    this._curtainFrameCounter = 0;

    this.curtains = [];
    this.clouds = [];
    this.plantLeaves = [];
    this.ships = [];
    this.harbourGlintTex = null;
    this.moonMesh = null;
    this.starsGroup = null;
    this.waterRipples = [];

    this._buildDeskAndProps();
    this._buildWallsAndWindow();
    this._buildVictoriaHarbourScenery();
    this._buildMovingShips();
    this._buildCurtains();

    this.cat = new RoomOrangeCat(this.group);
  }

  _buildWoodTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c48f5a';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 3) {
      const shade = Math.sin(y * 0.17) * 10 + (Math.random() - 0.5) * 8;
      ctx.fillStyle = shade > 0 ? 'rgba(255, 224, 185, 0.14)' : 'rgba(92, 54, 24, 0.14)';
      ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildDeskAndProps() {
    const woodMat = new THREE.MeshStandardMaterial({
      map: this._buildWoodTexture(),
      roughness: 0.62,
      metalness: 0.05,
    });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(32, 0.9, 14), woodMat);
    deskTop.position.set(0, -5.26, -1.8);
    deskTop.receiveShadow = true;
    this.group.add(deskTop);

    const trimBand = new THREE.Mesh(
      new THREE.BoxGeometry(32, 2.4, 13.4),
      new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.72 })
    );
    trimBand.position.set(0, -6.9, -2.0);
    this.group.add(trimBand);

    // 3-step cantilevered staggered oak cat tree beside the right tank wall:
    // Positioned forward along the right glass (z ~ 2.05..2.45) with a single back-right
    // spine post at (10.85, 0.75) so the tank's front-right vertical frame never slices
    // across the cat and launch zones have zero overhead plank obstruction
    const perchGroup = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8f6239, roughness: 0.78 });
    const spineX = 10.85;
    const spineZ = 0.75;
    const spineH = 4.14 - (-4.81);
    const spinePost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, spineH, 12),
      postMat
    );
    spinePost.position.set(spineX, -4.81 + spineH * 0.5, spineZ);
    spinePost.castShadow = true;
    spinePost.receiveShadow = true;
    perchGroup.add(spinePost);

    const stepSpecs = [
      { x: 8.65, y: -2.43, z: 2.35, w: 2.30, d: 1.80 },  // Level 0 top = -2.35 (x: 7.50..9.80)
      { x: 10.15, y: 0.77, z: 2.05, w: 1.80, d: 1.55 },  // Level 1 top =  0.85 (x: 9.25..11.05)
      { x: 8.35, y: 4.06, z: 2.45, w: 1.80, d: 1.65 },   // Level 2 top =  4.14 (x: 7.45..9.25, clear of front frame)
    ];
    for (const st of stepSpecs) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(st.w, 0.16, st.d), woodMat);
      plank.position.set(st.x, st.y, st.z);
      plank.castShadow = true;
      plank.receiveShadow = true;
      perchGroup.add(plank);

      // Horizontal/angled bracket arm strictly underneath the shelf (never protruding above plank top)
      const dx = st.x - spineX;
      const dz = st.z - spineZ;
      const armLen = Math.hypot(dx, dz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.14, 0.16), postMat);
      arm.position.set((st.x + spineX) * 0.5, st.y - 0.15, (st.z + spineZ) * 0.5);
      arm.rotation.y = -Math.atan2(dz, dx);
      perchGroup.add(arm);
    }
    this.group.add(perchGroup);

    // Pooled water-surface ripples (y = 3.76) triggered when the cat dips its paw
    const rippleGeo = new THREE.RingGeometry(0.12, 0.19, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const rippleMat = new THREE.MeshBasicMaterial({
        color: 0xd8f5ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(rippleGeo, rippleMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.waterRipples.push({ mesh, mat: rippleMat, life: 0, maxLife: 1.05 });
    }

    // Potted houseplant on the left side of the tank
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-9.1, -4.81, -0.8);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.48, 1.05, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97d54, roughness: 0.75 })
    );
    pot.position.y = 0.52;
    plantGroup.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.08, 14),
      new THREE.MeshStandardMaterial({ color: 0x4b3323, roughness: 0.95 })
    );
    soil.position.y = 1.02;
    plantGroup.add(soil);

    const leafGeo = new THREE.SphereGeometry(0.44, 10, 8);
    leafGeo.scale(0.65, 1.7, 0.14);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x38b864, roughness: 0.55 });
    for (let i = 0; i < 7; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.05, 0);
      pivot.rotation.y = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(0, 0.75 + (i % 2) * 0.22, 0.25);
      leaf.rotation.x = 0.45 + (i % 3) * 0.15;
      pivot.add(leaf);
      plantGroup.add(pivot);
      this.plantLeaves.push({ pivot, baseRotX: pivot.rotation.x, phase: i * 0.9 });
    }
    this.group.add(plantGroup);

    // Cozy fish-food jar & warm ceramic mug moved right so the cat has clear desk space
    const jarGroup = new THREE.Group();
    jarGroup.position.set(11.8, -4.81, -2.2);

    const jarBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.95, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.78, roughness: 0.2 })
    );
    jarBody.position.y = 0.48;
    jarGroup.add(jarBody);

    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: 0x2d7ba8, roughness: 0.4 })
    );
    jarLid.position.y = 1.02;
    jarGroup.add(jarLid);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.62, 14),
      new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.35 })
    );
    mug.position.set(1.05, 0.31, 0.45);
    jarGroup.add(mug);

    this.group.add(jarGroup);
  }

  _buildWallsAndWindow() {
    this.wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.9 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xfafcff, roughness: 0.35, metalness: 0.25 });

    const wallZ = -10.6;
    const winW = 18.0;
    const winH = 11.2;
    const winY = 1.05;

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), this.wallMat);
    leftWall.position.set(-winW / 2 - 12, 1, wallZ);
    this.group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), this.wallMat);
    rightWall.position.set(winW / 2 + 12, 1, wallZ);
    this.group.add(rightWall);

    const topWall = new THREE.Mesh(new THREE.PlaneGeometry(winW + 2, 10), this.wallMat);
    topWall.position.set(0, winY + winH / 2 + 5, wallZ);
    this.group.add(topWall);

    const bottomWall = new THREE.Mesh(new THREE.PlaneGeometry(winW + 2, 8), this.wallMat);
    bottomWall.position.set(0, winY - winH / 2 - 4, wallZ);
    this.group.add(bottomWall);

    // High-rise IFC architectural window frame & sleek mullions
    const frameDepth = 0.45;
    const frameThick = 0.3;
    const frameZ = -10.35;

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + frameThick * 2, frameThick, frameDepth), this.trimMat);
    topFrame.position.set(0, winY + winH / 2, frameZ);
    this.group.add(topFrame);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 1.2, 0.34, 0.95), this.trimMat);
    sill.position.set(0, winY - winH / 2, frameZ + 0.25);
    this.group.add(sill);

    [-winW / 2, winW / 2].forEach((fx) => {
      const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, frameDepth), this.trimMat);
      sideFrame.position.set(fx, winY, frameZ);
      this.group.add(sideFrame);
    });

    // Subtle skyscraper window mullions (two slim vertical dividers)
    [-4.5, 4.5].forEach((mx) => {
      const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, winH, 0.2), this.trimMat);
      vMullion.position.set(mx, winY, frameZ);
      this.group.add(vMullion);
    });

    const hMullion = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.11, 0.2), this.trimMat);
    hMullion.position.set(0, winY + 2.5, frameZ);
    this.group.add(hMullion);

    // Curtain rod across top of window
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x6f5542, metalness: 0.4, roughness: 0.45 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, winW + 2.8, 12), rodMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, winY + winH / 2 + 0.55, -9.55);
    this.group.add(rod);

    [-winW / 2 - 1.4, winW / 2 + 1.4].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), rodMat);
      finial.position.set(fx, winY + winH / 2 + 0.55, -9.55);
      this.group.add(finial);
    });
  }

  _buildHarbourPanoramaTexture(palette) {
    if (!this._skyCanvas) {
      this._skyCanvas = document.createElement('canvas');
      this._skyCanvas.width = 1024;
      this._skyCanvas.height = 512;
      this._skyTex = new THREE.CanvasTexture(this._skyCanvas);
      this._skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    const ctx = this._skyCanvas.getContext('2d');
    const W = 1024;
    const H = 512;
    const horizonY = 278; // ~y = 0.05 in world space from IFC 81/F overlooking Kowloon & Harbour

    // 1. Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.55, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, horizonY + 4);

    // 2. Distant Kowloon mountain ridge + Lion Rock silhouette
    ctx.fillStyle = palette.mountain;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(0, 212);
    ctx.quadraticCurveTo(110, 184, 215, 218);
    ctx.quadraticCurveTo(320, 178, 430, 206);
    // Lion Rock bump
    ctx.lineTo(485, 168);
    ctx.lineTo(525, 162);
    ctx.lineTo(555, 195);
    ctx.quadraticCurveTo(680, 174, 810, 208);
    ctx.quadraticCurveTo(920, 182, 1024, 214);
    ctx.lineTo(1024, horizonY);
    ctx.closePath();
    ctx.fill();

    // 3. Kowloon / West Kowloon (ICC) / Tsim Sha Tsui waterfront skyline
    const buildings = [
      // West Kowloon & iconic tall ICC tower on the left
      { x: 45, w: 34, h: 48 },
      { x: 88, w: 38, h: 66 },
      { x: 136, w: 48, h: 158, isICC: true }, // International Commerce Centre (ICC)
      { x: 194, w: 36, h: 72 },
      { x: 238, w: 42, h: 58 },
      { x: 288, w: 32, h: 86 },
      // TST Waterfront & K11 / Cultural Centre
      { x: 332, w: 46, h: 62 },
      { x: 386, w: 54, h: 88 },
      { x: 448, w: 34, h: 52 },
      { x: 492, w: 42, h: 98 },
      { x: 542, w: 62, h: 40 }, // Cultural Centre low sweep
      { x: 612, w: 38, h: 78 },
      { x: 658, w: 48, h: 104 }, // K11 / Victoria Dockside
      { x: 714, w: 36, h: 68 },
      // Hung Hom / East Kowloon / Kai Tak
      { x: 760, w: 44, h: 82 },
      { x: 812, w: 38, h: 60 },
      { x: 858, w: 48, h: 94 },
      { x: 916, w: 40, h: 72 },
      { x: 964, w: 38, h: 56 },
    ];

    buildings.forEach((b, idx) => {
      const topY = horizonY - b.h;
      ctx.fillStyle = palette.skylineBase;

      if (b.isICC) {
        // Tapered ICC silhouette
        ctx.beginPath();
        ctx.moveTo(b.x, horizonY);
        ctx.lineTo(b.x + 4, topY);
        ctx.lineTo(b.x + b.w - 4, topY);
        ctx.lineTo(b.x + b.w, horizonY);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(b.x, topY, b.w, b.h);
      }

      // Crisp glass facade highlights (day) or glowing Victoria Harbour lights (night)
      if (palette.isNight) {
        const neonColors = ['#66f4ff', '#ffd147', '#ff74b8', '#79ffba'];
        ctx.fillStyle = neonColors[idx % neonColors.length];
        for (let wy = topY + 6; wy < horizonY - 6; wy += 9) {
          for (let wx = b.x + 6; wx < b.x + b.w - 6; wx += 8) {
            if (((wx + wy + idx) % 3) !== 0) {
              ctx.fillRect(wx, wy, 4, 4);
            }
          }
        }
      } else {
        ctx.fillStyle = palette.skylineAccent;
        ctx.globalAlpha = 0.42;
        ctx.fillRect(b.x + 3, topY + 4, Math.max(4, b.w * 0.25), b.h - 6);
        for (let wy = topY + 8; wy < horizonY - 6; wy += 11) {
          ctx.fillRect(b.x + 5, wy, b.w - 10, 2);
        }
        ctx.globalAlpha = 1.0;
      }
    });

    // Waterfront promenade line
    ctx.fillStyle = palette.isNight ? '#3cf2ff' : '#e6f5fa';
    ctx.fillRect(0, horizonY - 2, W, 3);

    // 4. Victoria Harbour sea surface (looking down from 81/F!)
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    seaGrad.addColorStop(0, palette.seaTop);
    seaGrad.addColorStop(1, palette.seaBot);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Subtle static horizontal shimmer streaks across harbour
    ctx.fillStyle = palette.isNight ? 'rgba(110, 235, 255, 0.16)' : 'rgba(255, 255, 255, 0.2)';
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 173) % (W - 60)) + 10;
      const ry = horizonY + 10 + ((i * 53) % (H - horizonY - 18));
      const rw = 18 + (i % 5) * 14;
      ctx.fillRect(rx, ry, rw, 2);
    }

    this._skyTex.needsUpdate = true;
    return this._skyTex;
  }

  _buildVictoriaHarbourScenery() {
    const skyZ = -13.6;
    const skyMat = new THREE.MeshBasicMaterial({
      map: this._buildHarbourPanoramaTexture(ROOM_LIGHT_PALETTES.daylight),
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 15), skyMat);
    skyPlane.position.set(0, 1.3, skyZ);
    this.group.add(skyPlane);

    // Animated sparkling sunlit sea glint overlay over the lower Victoria Harbour half
    const glintCanvas = document.createElement('canvas');
    glintCanvas.width = 256;
    glintCanvas.height = 128;
    const gCtx = glintCanvas.getContext('2d');
    gCtx.clearRect(0, 0, 256, 128);
    gCtx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    for (let i = 0; i < 48; i++) {
      const gx = (i * 47) % 240;
      const gy = (i * 29) % 120;
      gCtx.fillRect(gx, gy, 10 + (i % 4) * 6, 2);
    }
    this.harbourGlintTex = new THREE.CanvasTexture(glintCanvas);
    this.harbourGlintTex.wrapS = THREE.RepeatWrapping;
    this.harbourGlintTex.wrapT = THREE.RepeatWrapping;
    this.harbourGlintTex.repeat.set(3, 2);

    const glintPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 6.2),
      new THREE.MeshBasicMaterial({
        map: this.harbourGlintTex,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    // Aligns over the water portion below Kowloon horizon
    glintPlane.position.set(0, -2.6, skyZ + 0.08);
    this.group.add(glintPlane);

    // Night moon + stars (shown only in abyss mode)
    this.moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff5c0 })
    );
    this.moonMesh.position.set(5.4, 5.2, skyZ + 0.14);
    this.moonMesh.visible = false;
    this.group.add(this.moonMesh);

    this.starsGroup = new THREE.Group();
    const starGeo = new THREE.CircleGeometry(0.06, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 20; i++) {
      const s = new THREE.Mesh(starGeo, starMat);
      s.position.set(
        (Math.sin(i * 4.3) * 0.46) * 18,
        3.0 + Math.cos(i * 2.9) * 2.6,
        skyZ + 0.12
      );
      this.starsGroup.add(s);
    }
    this.starsGroup.visible = false;
    this.group.add(this.starsGroup);

    // Fluffy drifting daytime clouds high above Lion Rock
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
    const puffGeo = new THREE.SphereGeometry(0.58, 10, 8);
    const cloudConfigs = [
      { x: -6.8, y: 5.1, scale: 1.0, speed: 0.22 },
      { x: -1.0, y: 5.6, scale: 0.85, speed: 0.16 },
      { x: 4.8, y: 4.8, scale: 1.1, speed: 0.19 },
      { x: 9.2, y: 5.4, scale: 0.9, speed: 0.14 },
    ];
    cloudConfigs.forEach((cfg) => {
      const cGroup = new THREE.Group();
      [
        [0, 0, 1.0],
        [-0.65, -0.1, 0.78],
        [0.68, -0.12, 0.82],
        [0.2, 0.24, 0.72],
      ].forEach(([px, py, ps]) => {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(px, py, 0);
        puff.scale.set(ps * 1.25, ps * 0.82, 0.5);
        cGroup.add(puff);
      });
      cGroup.position.set(cfg.x, cfg.y, skyZ + 0.45);
      cGroup.scale.setScalar(cfg.scale);
      this.group.add(cGroup);
      this.clouds.push({ group: cGroup, speed: cfg.speed });
    });
  }

  _createShipMesh(kind) {
    const ship = new THREE.Group();
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Soft white V-wake behind vessel
    const wake = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.4, 3),
      new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.55 })
    );
    wake.rotation.z = Math.PI / 2;
    wake.scale.set(0.35, 1, 0.4);
    wake.position.set(-0.95, -0.05, 0);
    ship.add(wake);

    if (kind === 'starferry') {
      // Classic HK Star Ferry: green lower hull + white upper deck + yellow chimney
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.32), new THREE.MeshBasicMaterial({ color: 0x168049 }));
      ship.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.28), whiteMat);
      cabin.position.y = 0.17;
      ship.add(cabin);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 8), new THREE.MeshBasicMaterial({ color: 0xffd147 }));
      funnel.position.y = 0.31;
      ship.add(funnel);
    } else if (kind === 'junk') {
      // Classic HK Red-Sail Junk Boat (Aqua Luna style)
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0x6b3e1f }));
      ship.add(hull);
      const sailMat = new THREE.MeshBasicMaterial({ color: 0xd93636, side: THREE.DoubleSide });
      [-0.26, 0.02, 0.28].forEach((sx, i) => {
        const h = i === 1 ? 0.55 : 0.42;
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.24, h), sailMat);
        sail.position.set(sx, 0.12 + h * 0.5, 0);
        ship.add(sail);
      });
    } else if (kind === 'cargo') {
      // Container cargo ship passing through the harbour
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, 0.4), new THREE.MeshBasicMaterial({ color: 0x26384d }));
      ship.add(hull);
      const boxColors = [0xe8533f, 0x3b8eea, 0xf2a93b, 0x38b86d];
      for (let c = 0; c < 4; c++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 0.18, 0.32),
          new THREE.MeshBasicMaterial({ color: boxColors[c] })
        );
        box.position.set(-0.55 + c * 0.34, 0.18, 0);
        ship.add(box);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.34), whiteMat);
      bridge.position.set(0.68, 0.24, 0);
      ship.add(bridge);
    } else if (kind === 'cruise') {
      // White Ocean Cruise Liner
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.42), whiteMat);
      ship.add(hull);
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.18, 0.36), new THREE.MeshBasicMaterial({ color: 0xd8eefc }));
      deck2.position.set(-0.08, 0.2, 0);
      ship.add(deck2);
      const funnel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.16), new THREE.MeshBasicMaterial({ color: 0x2568a8 }));
      funnel.position.set(-0.35, 0.36, 0);
      ship.add(funnel);
    } else {
      // Fast Harbour Water Taxi / Cruiser
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.26), whiteMat);
      ship.add(hull);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.24), new THREE.MeshBasicMaterial({ color: 0x1c99e8 }));
      stripe.position.set(-0.06, 0.12, 0);
      ship.add(stripe);
    }

    return ship;
  }

  _buildMovingShips() {
    // Distinct sea lanes across Victoria Harbour (visible above sandbed & across window)
    const configs = [
      { kind: 'starferry', x: -6.2, y: -0.42, z: -13.15, dir: 1, speed: 0.42, scale: 0.95 },
      { kind: 'junk', x: 3.4, y: -1.15, z: -12.95, dir: -1, speed: 0.32, scale: 1.05 },
      { kind: 'cargo', x: -2.5, y: -2.05, z: -12.75, dir: 1, speed: 0.24, scale: 1.15 },
      { kind: 'cruise', x: 6.8, y: -0.78, z: -13.05, dir: -1, speed: 0.28, scale: 1.0 },
      { kind: 'taxi', x: -8.0, y: -2.85, z: -12.6, dir: 1, speed: 0.62, scale: 0.95 },
    ];

    configs.forEach((cfg, idx) => {
      const mesh = this._createShipMesh(cfg.kind);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.scale.set(cfg.scale * cfg.dir, cfg.scale, cfg.scale);
      this.group.add(mesh);
      this.ships.push({
        mesh,
        baseY: cfg.y,
        dir: cfg.dir,
        speed: cfg.speed,
        phase: idx * 1.4,
      });
    });
  }

  _buildCurtains() {
    this.curtainMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf8,
      roughness: 0.85,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });

    const curtainConfigs = [
      { x: -7.5, side: -1, phase: 0.0 },
      { x: 7.5, side: 1, phase: 1.6 },
    ];

    curtainConfigs.forEach((cfg) => {
      const geo = new THREE.PlaneGeometry(4.6, 12.0, 10, 14);
      const pos = geo.attributes.position;
      const basePositions = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const pleatZ = Math.sin(x * 3.4) * 0.22;
        pos.setZ(i, pleatZ);
        basePositions[i * 3] = x;
        basePositions[i * 3 + 1] = y;
        basePositions[i * 3 + 2] = pleatZ;
      }
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, this.curtainMat);
      mesh.position.set(cfg.x, 1.15, -9.45);
      this.group.add(mesh);
      this.curtains.push({
        mesh,
        basePositions,
        side: cfg.side,
        phase: cfg.phase,
        height: 12.0,
      });
    });
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality === 'low' ? 'low' : 'high';
    this.cat?.setGraphicsQuality(this.graphicsQuality);
  }

  setLightMode(modeKey) {
    const palette = ROOM_LIGHT_PALETTES[modeKey] || ROOM_LIGHT_PALETTES.daylight;
    this.wallMat.color.setHex(palette.wall);
    this.trimMat.color.setHex(palette.trim);
    this.curtainMat.color.setHex(palette.curtain);
    this._buildHarbourPanoramaTexture(palette);

    if (this.moonMesh) this.moonMesh.visible = palette.isNight;
    if (this.starsGroup) this.starsGroup.visible = palette.isNight;
    this.cat?.setLightMode(palette.isNight ? 'night' : 'daylight');
  }

  _spawnWaterRipple(x, z) {
    for (const r of this.waterRipples) {
      if (r.life <= 0) {
        r.life = r.maxLife;
        r.mesh.position.set(x, 3.76, z);
        r.mesh.scale.setScalar(1);
        r.mesh.visible = true;
        r.mat.opacity = 0.72;
        return;
      }
    }
  }

  update(dt, elapsed, ctx = {}) {
    // 0. Orange tabby cat & water-surface ripples
    if (this.cat) {
      this.cat.update(dt, elapsed, {
        fishEntities: ctx.fishEntities,
        onDipWater: (x, y, z) => {
          this._spawnWaterRipple(x, z);
          ctx.onDipWater?.(x, y, z);
        },
        onCatSound: ctx.onCatSound,
      });
    }
    for (const r of this.waterRipples) {
      if (r.life > 0) {
        r.life -= dt;
        const p = 1 - Math.max(0, r.life / r.maxLife);
        r.mesh.scale.setScalar(1 + p * 5.2);
        r.mat.opacity = (1 - p) * 0.72;
        if (r.life <= 0) r.mesh.visible = false;
      }
    }
    // 1. Drifting clouds above Victoria Harbour
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 10.8) {
        c.group.position.x = -10.8;
      }
    }

    // 2. Harbour water glint drift
    if (this.harbourGlintTex) {
      this.harbourGlintTex.offset.x = elapsed * 0.015;
    }

    // 3. Ships sailing smoothly across Victoria Harbour
    for (const ship of this.ships) {
      ship.mesh.position.x += ship.dir * ship.speed * dt;
      ship.mesh.position.y = ship.baseY + Math.sin(elapsed * 1.8 + ship.phase) * 0.025;
      if (ship.dir > 0 && ship.mesh.position.x > 11.2) {
        ship.mesh.position.x = -11.2;
      } else if (ship.dir < 0 && ship.mesh.position.x < -11.2) {
        ship.mesh.position.x = 11.2;
      }
    }

    // 4. Gentle indoor potted plant leaf sway
    for (const leaf of this.plantLeaves) {
      leaf.pivot.rotation.x = leaf.baseRotX + Math.sin(elapsed * 1.4 + leaf.phase) * 0.05;
    }

    // 5. Wind-blown sheer curtains (throttled in Low graphics mode)
    this._curtainFrameCounter++;
    if (this.graphicsQuality === 'low' && this._curtainFrameCounter % 3 !== 0) {
      return;
    }

    for (const c of this.curtains) {
      const pos = c.mesh.geometry.attributes.position;
      const base = c.basePositions;
      const halfH = c.height * 0.5;

      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];

        const dropFactor = Math.max(0, (halfH - by) / c.height);
        const breezeWave =
          Math.sin(elapsed * 1.65 + by * 0.45 + bx * 0.6 + c.phase) * 0.34 +
          Math.sin(elapsed * 2.7 + by * 0.85 + c.phase * 1.3) * 0.14;
        const inwardPush = (Math.sin(elapsed * 0.95 + c.phase) * 0.5 + 0.5) * 0.26 * (-c.side);

        pos.setX(i, bx + inwardPush * dropFactor + breezeWave * 0.18 * dropFactor);
        pos.setZ(i, bz + (0.28 + breezeWave) * dropFactor);
      }
      pos.needsUpdate = true;
    }
  }
}
