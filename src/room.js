import * as THREE from 'three';

const ROOM_LIGHT_PALETTES = {
  daylight: {
    wall: 0xf4ead8,
    trim: 0xffffff,
    curtain: 0xfffcf5,
    skyTop: '#5fc6ff',
    skyMid: '#9fe2ff',
    skyBot: '#eefaff',
    isNight: false,
  },
  sunset: {
    wall: 0xecd3c1,
    trim: 0xfff2e6,
    curtain: 0xffe4cf,
    skyTop: '#7e6bc4',
    skyMid: '#ff926b',
    skyBot: '#ffe29f',
    isNight: false,
  },
  abyss: {
    wall: 0x3b4861,
    trim: 0x8ea4c8,
    curtain: 0xb7c9e6,
    skyTop: '#071329',
    skyMid: '#122b54',
    skyBot: '#214578',
    isNight: true,
  },
};

/**
 * Builds a cozy 3D home living-room environment around the fish tank:
 * warm oak tabletop, potted plant & jar, sunlit window frame, drifting clouds,
 * swaying exterior leaves, and wind-blown sheer curtains.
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
    this.outerBushes = [];
    this.moonMesh = null;
    this.starsGroup = null;

    this._buildDeskAndProps();
    this._buildWallsAndWindow();
    this._buildOutsideScenery();
    this._buildCurtains();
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
    // Wide warm oak aquarium cabinet/tabletop right below the tank stand
    const woodMat = new THREE.MeshStandardMaterial({
      map: this._buildWoodTexture(),
      roughness: 0.62,
      metalness: 0.05,
    });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(32, 0.9, 14), woodMat);
    deskTop.position.set(0, -5.26, -1.8);
    deskTop.receiveShadow = true;
    this.group.add(deskTop);

    // Cabinet front trim
    const trimBand = new THREE.Mesh(
      new THREE.BoxGeometry(32, 2.4, 13.4),
      new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.72 })
    );
    trimBand.position.set(0, -6.9, -2.0);
    this.group.add(trimBand);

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

    // Cozy fish-food jar & warm ceramic mug on the right side of the tank
    const jarGroup = new THREE.Group();
    jarGroup.position.set(8.8, -4.81, -0.5);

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
    this.wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.9 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });

    const wallZ = -10.6;
    const winW = 17.0;
    const winH = 10.6;
    const winY = 1.1; // centered behind & slightly above the tank

    // Surrounding plaster walls creating the window cutout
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

    // Crisp white wooden window frame & mullions
    const frameDepth = 0.45;
    const frameThick = 0.32;
    const frameZ = -10.35;

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + frameThick * 2, frameThick, frameDepth), this.trimMat);
    topFrame.position.set(0, winY + winH / 2, frameZ);
    this.group.add(topFrame);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 1.2, 0.36, 0.95), this.trimMat);
    sill.position.set(0, winY - winH / 2, frameZ + 0.25);
    this.group.add(sill);

    [-winW / 2, winW / 2].forEach((fx) => {
      const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, frameDepth), this.trimMat);
      sideFrame.position.set(fx, winY, frameZ);
      this.group.add(sideFrame);
    });

    // Window cross mullions
    const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, winH, 0.24), this.trimMat);
    vMullion.position.set(0, winY, frameZ);
    this.group.add(vMullion);

    const hMullion = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.16, 0.24), this.trimMat);
    hMullion.position.set(0, winY + 1.4, frameZ);
    this.group.add(hMullion);

    // Curtain rod across top of window
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x6f5542, metalness: 0.4, roughness: 0.45 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, winW + 3.2, 12), rodMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, winY + winH / 2 + 0.55, -9.55);
    this.group.add(rod);

    [-winW / 2 - 1.6, winW / 2 + 1.6].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), rodMat);
      finial.position.set(fx, winY + winH / 2 + 0.55, -9.55);
      this.group.add(finial);
    });
  }

  _buildSkyCanvasTexture(palette) {
    if (!this._skyCanvas) {
      this._skyCanvas = document.createElement('canvas');
      this._skyCanvas.width = 256;
      this._skyCanvas.height = 256;
      this._skyTex = new THREE.CanvasTexture(this._skyCanvas);
      this._skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    const ctx = this._skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(0.52, palette.skyMid);
    grad.addColorStop(1, palette.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    this._skyTex.needsUpdate = true;
    return this._skyTex;
  }

  _buildOutsideScenery() {
    const skyZ = -13.4;
    const skyMat = new THREE.MeshBasicMaterial({
      map: this._buildSkyCanvasTexture(ROOM_LIGHT_PALETTES.daylight),
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 15), skyMat);
    skyPlane.position.set(0, 1.3, skyZ);
    this.group.add(skyPlane);

    // Night moon + stars (shown in abyss light mode)
    this.moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff5c0 })
    );
    this.moonMesh.position.set(5.2, 4.6, skyZ + 0.15);
    this.moonMesh.visible = false;
    this.group.add(this.moonMesh);

    this.starsGroup = new THREE.Group();
    const starGeo = new THREE.CircleGeometry(0.07, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 22; i++) {
      const s = new THREE.Mesh(starGeo, starMat);
      s.position.set(
        (Math.sin(i * 4.3) * 0.46) * 18,
        1.2 + Math.cos(i * 2.9) * 4.2,
        skyZ + 0.12
      );
      this.starsGroup.add(s);
    }
    this.starsGroup.visible = false;
    this.group.add(this.starsGroup);

    // Fluffy drifting 3D clouds outside the window
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    const puffGeo = new THREE.SphereGeometry(0.62, 10, 8);
    const cloudConfigs = [
      { x: -6.5, y: 4.9, scale: 1.05, speed: 0.24 },
      { x: -0.8, y: 5.5, scale: 0.88, speed: 0.18 },
      { x: 4.8, y: 4.3, scale: 1.15, speed: 0.21 },
      { x: 9.2, y: 5.2, scale: 0.92, speed: 0.16 },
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
      cGroup.position.set(cfg.x, cfg.y, skyZ + 0.5);
      cGroup.scale.setScalar(cfg.scale);
      this.group.add(cGroup);
      this.clouds.push({ group: cGroup, speed: cfg.speed });
    });

    // Soft swaying green treetops just outside the lower window sill
    const bushGeo = new THREE.SphereGeometry(1.15, 12, 10);
    const bushColors = [0x4bc46c, 0x38ab59, 0x5ed17d];
    for (let i = 0; i < 8; i++) {
      const bush = new THREE.Mesh(
        bushGeo,
        new THREE.MeshStandardMaterial({ color: bushColors[i % bushColors.length], roughness: 0.8 })
      );
      const bx = -7.6 + i * 2.2;
      const by = -3.75 + (i % 2) * 0.35;
      bush.scale.set(1.3, 0.95 + (i % 3) * 0.18, 0.6);
      bush.position.set(bx, by, -11.7);
      this.group.add(bush);
      this.outerBushes.push({ mesh: bush, baseX: bx, phase: i * 0.8 });
    }
  }

  _buildCurtains() {
    this.curtainMat = new THREE.MeshStandardMaterial({
      color: 0xfffcf5,
      roughness: 0.85,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    const curtainConfigs = [
      { x: -6.9, side: -1, phase: 0.0 },
      { x: 6.9, side: 1, phase: 1.6 },
    ];

    curtainConfigs.forEach((cfg) => {
      const geo = new THREE.PlaneGeometry(4.8, 11.6, 10, 14);
      const pos = geo.attributes.position;
      const basePositions = new Float32Array(pos.count * 3);

      // Add natural vertical fabric pleats at rest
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
        height: 11.6,
      });
    });
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality === 'low' ? 'low' : 'high';
  }

  setLightMode(modeKey) {
    const palette = ROOM_LIGHT_PALETTES[modeKey] || ROOM_LIGHT_PALETTES.daylight;
    this.wallMat.color.setHex(palette.wall);
    this.trimMat.color.setHex(palette.trim);
    this.curtainMat.color.setHex(palette.curtain);
    this._buildSkyCanvasTexture(palette);

    if (this.moonMesh) this.moonMesh.visible = palette.isNight;
    if (this.starsGroup) this.starsGroup.visible = palette.isNight;
  }

  update(dt, elapsed) {
    // 1. Drifting clouds outside the window
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 10.5) {
        c.group.position.x = -10.5;
      }
    }

    // 2. Gentle breeze swaying outer bushes and indoor potted plant leaves
    for (const b of this.outerBushes) {
      b.mesh.position.x = b.baseX + Math.sin(elapsed * 1.15 + b.phase) * 0.08;
    }
    for (const leaf of this.plantLeaves) {
      leaf.pivot.rotation.x = leaf.baseRotX + Math.sin(elapsed * 1.4 + leaf.phase) * 0.05;
    }

    // 3. Wind-blown sheer curtains (throttled in Low graphics mode)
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

        // Top hem pinned to curtain rod (0 displacement at top, full breeze at bottom)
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
