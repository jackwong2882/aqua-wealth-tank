import * as THREE from 'three';
import { TANK_BOUNDS } from './state.js';
import { NaturalAquascape } from './aquascape.js';

/**
 * Builds and animates the 3D aquarium tank, water surface, sandbed, ambient bubbles,
 * and all purchasable 3D tank equipment.
 */
export class AquariumTank {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.bubbles = [];
    this.kelpBlades = [];
    this.crabs = [];
    this.floorObstacles = [];
    this.chest = null;
    this.chestTimer = 10.0;
    this.chestOpenProgress = 0;
    this.chestOpening = false;
    this.waterSurface = null;
    this.causticPlane = null;
    this.sunbeams = [];
    this.ledBar = null;
    this.ledStripMat = null;
    this.heaterGlowMat = null;
    this.graphicsQuality = 'high';
    this._waterFrameCounter = 0;
    this._airSoundTimer = 1.8;
    this._tempBubbleGeo = new THREE.SphereGeometry(0.06, 8, 8);
    this._tempBubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.65,
      roughness: 0.05,
    });

    this.equipmentGroups = {
      airStone: new THREE.Group(),
      reefDecor: new THREE.Group(),
      ledLamp: new THREE.Group(),
      treasureChest: new THREE.Group(),
      collectorCrab: new THREE.Group(),
      heater: new THREE.Group(),
    };

    Object.values(this.equipmentGroups).forEach((g) => this.group.add(g));

    this._buildTankStructure();
    this._buildSandbed();
    this._buildWaterEffects();
    this._seedAmbientBubbles();

    this.aquascape = new NaturalAquascape(this.group);
    this.baseObstacles = this.aquascape.getBaseObstacles();
    this.floorObstacles = [...this.baseObstacles];
    this.swimObstacles = [...this.aquascape.getSwimObstacles()];
  }

  _buildTankStructure() {
    const { width, height, depth } = TANK_BOUNDS;

    // Dark pedestal / aquarium stand
    const standGeo = new THREE.BoxGeometry(width + 0.9, 0.7, depth + 0.9);
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x0b1724,
      roughness: 0.45,
      metalness: 0.35,
    });
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.y = -height / 2 - 0.36;
    stand.receiveShadow = true;
    this.group.add(stand);

    // Subtle rim frame (bottom & top corners)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x15273b,
      roughness: 0.35,
      metalness: 0.55,
    });

    const barThickness = 0.14;
    const topBars = [
      [width + barThickness, barThickness, barThickness, 0, height / 2, depth / 2],
      [width + barThickness, barThickness, barThickness, 0, height / 2, -depth / 2],
      [barThickness, barThickness, depth + barThickness, -width / 2, height / 2, 0],
      [barThickness, barThickness, depth + barThickness, width / 2, height / 2, 0],
    ];
    const sidePosts = [
      [-width / 2, 0, depth / 2],
      [width / 2, 0, depth / 2],
      [-width / 2, 0, -depth / 2],
      [width / 2, 0, -depth / 2],
    ];

    topBars.forEach(([w, h, d, x, y, z]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, z);
      this.group.add(m);
    });

    sidePosts.forEach(([x, y, z]) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(barThickness * 0.85, height, barThickness * 0.85),
        frameMat
      );
      m.position.set(x, y, z);
      this.group.add(m);
    });

    // Bright Insaniquarium-style sunlit tropical backdrop
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512;
    bgCanvas.height = 256;
    const bgCtx = bgCanvas.getContext('2d');
    const bgGrad = bgCtx.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0, '#5be3ff');
    bgGrad.addColorStop(0.32, '#22a6e3');
    bgGrad.addColorStop(0.75, '#1270ad');
    bgGrad.addColorStop(1, '#0b4b7a');
    bgCtx.fillStyle = bgGrad;
    bgCtx.fillRect(0, 0, 512, 256);

    // Subtle soft distant reef silhouettes near bottom
    bgCtx.fillStyle = 'rgba(10, 66, 108, 0.38)';
    bgCtx.beginPath();
    bgCtx.moveTo(0, 256);
    bgCtx.lineTo(0, 212);
    bgCtx.quadraticCurveTo(70, 182, 140, 214);
    bgCtx.quadraticCurveTo(220, 232, 310, 196);
    bgCtx.quadraticCurveTo(410, 174, 512, 208);
    bgCtx.lineTo(512, 256);
    bgCtx.closePath();
    bgCtx.fill();

    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: bgTex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    backWall.position.z = -depth / 2;
    this.group.add(backWall);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaef2ff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      metalness: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), glassMat);
    leftGlass.rotation.y = Math.PI / 2;
    leftGlass.position.x = -width / 2;
    this.group.add(leftGlass);

    const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), glassMat);
    rightGlass.rotation.y = -Math.PI / 2;
    rightGlass.position.x = width / 2;
    this.group.add(rightGlass);

    // Subtle glass edge lines for crisp tank readability
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, depth));
    const edgeLine = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.25 })
    );
    this.group.add(edgeLine);
  }

  _buildSandbed() {
    const { width, depth, sandY } = TANK_BOUNDS;
    const geo = new THREE.PlaneGeometry(width - 0.12, depth - 0.12, 42, 26);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ripple =
        Math.sin(x * 1.15) * 0.1 +
        Math.cos(z * 1.45) * 0.08 +
        Math.sin((x + z) * 0.65) * 0.07;
      pos.setY(i, ripple);
    }
    geo.computeVertexNormals();

    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xf2dda4,
      roughness: 0.88,
      metalness: 0.02,
    });
    const sand = new THREE.Mesh(geo, sandMat);
    sand.position.y = sandY;
    sand.receiveShadow = true;
    this.group.add(sand);

    // Base gravel pebbles
    const pebbleGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const pebbleColors = [0x89a1b5, 0xc2b29b, 0x71899c, 0xdcc59b];
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: pebbleColors[i % pebbleColors.length],
        roughness: 0.85,
      });
      const p = new THREE.Mesh(pebbleGeo, mat);
      const px = (Math.sin(i * 7.3) * 0.45) * width;
      const pz = (Math.cos(i * 4.9) * 0.43) * depth;
      const s = 0.55 + (i % 5) * 0.22;
      p.scale.set(s * 1.3, s * 0.6, s);
      p.position.set(px, sandY + 0.05, pz);
      p.rotation.y = i * 1.1;
      p.receiveShadow = true;
      this.group.add(p);
    }
  }

  _buildWaterEffects() {
    const { width, depth, waterTopY } = TANK_BOUNDS;

    // Animated water surface plane
    const waterGeo = new THREE.PlaneGeometry(width - 0.1, depth - 0.1, 28, 18);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x6ce3ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    this.waterSurface = new THREE.Mesh(waterGeo, waterMat);
    this.waterSurface.position.y = waterTopY;
    this.group.add(this.waterSurface);

    // Caustic shimmer overlay just above sandbed
    const causticGeo = new THREE.PlaneGeometry(width - 0.4, depth - 0.4);
    causticGeo.rotateX(-Math.PI / 2);
    const causticCanvas = document.createElement('canvas');
    causticCanvas.width = 256;
    causticCanvas.height = 256;
    const ctx = causticCanvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 45; i++) {
      const cx = (Math.sin(i * 3.1) * 0.5 + 0.5) * 256;
      const cy = (Math.cos(i * 5.7) * 0.5 + 0.5) * 256;
      const r = 18 + (i % 6) * 8;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      grad.addColorStop(0, 'rgba(170, 248, 255, 0.45)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const causticTex = new THREE.CanvasTexture(causticCanvas);
    causticTex.wrapS = THREE.RepeatWrapping;
    causticTex.wrapT = THREE.RepeatWrapping;
    causticTex.repeat.set(2, 1.5);

    this.causticMat = new THREE.MeshBasicMaterial({
      map: causticTex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.causticPlane = new THREE.Mesh(causticGeo, this.causticMat);
    this.causticPlane.position.y = TANK_BOUNDS.sandY + 0.14;
    this.group.add(this.causticPlane);

    // Volumetric sunlit god-rays descending from water surface
    const rayCanvas = document.createElement('canvas');
    rayCanvas.width = 128;
    rayCanvas.height = 256;
    const rayCtx = rayCanvas.getContext('2d');
    const rayGrad = rayCtx.createLinearGradient(0, 0, 0, 256);
    rayGrad.addColorStop(0, 'rgba(205, 252, 255, 0.28)');
    rayGrad.addColorStop(0.55, 'rgba(130, 238, 255, 0.11)');
    rayGrad.addColorStop(1, 'rgba(130, 238, 255, 0)');
    rayCtx.fillStyle = rayGrad;
    rayCtx.fillRect(0, 0, 128, 256);

    const rayTex = new THREE.CanvasTexture(rayCanvas);
    const rayGeo = new THREE.PlaneGeometry(2.3, TANK_BOUNDS.height - 0.6);
    const rayConfigs = [
      { x: -4.2, z: -1.6, tilt: -0.14, phase: 0.2 },
      { x: -1.1, z: -0.4, tilt: -0.1, phase: 1.7 },
      { x: 2.1, z: -1.3, tilt: -0.16, phase: 3.1 },
      { x: 4.7, z: -0.2, tilt: -0.12, phase: 4.4 },
    ];
    rayConfigs.forEach((cfg) => {
      const mat = new THREE.MeshBasicMaterial({
        map: rayTex,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(rayGeo, mat);
      beam.position.set(cfg.x, 0.1, cfg.z);
      beam.rotation.z = cfg.tilt;
      this.group.add(beam);
      this.sunbeams.push({ mesh: beam, baseX: cfg.x, baseTilt: cfg.tilt, phase: cfg.phase, mat });
    });
  }

  _seedAmbientBubbles() {
    const bubbleGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff9ff,
      transparent: true,
      opacity: 0.55,
      roughness: 0.05,
    });

    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(bubbleGeo, bubbleMat);
      const scale = 0.5 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      this._resetAmbientBubble(mesh, true);
      this.group.add(mesh);
      this.bubbles.push({
        mesh,
        speed: 0.7 + Math.random() * 0.9,
        wobblePhase: Math.random() * Math.PI * 2,
        source: 'ambient',
      });
    }
  }

  _resetAmbientBubble(mesh, randomY = false) {
    const { halfW, halfD, sandY, waterTopY } = TANK_BOUNDS;
    mesh.position.set(
      (Math.random() - 0.5) * (halfW * 1.75),
      randomY ? sandY + Math.random() * (waterTopY - sandY) : sandY + 0.2,
      (Math.random() - 0.5) * (halfD * 1.7)
    );
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality === 'low' ? 'low' : 'high';
    const isLow = this.graphicsQuality === 'low';
    this.aquascape?.setGraphicsQuality(this.graphicsQuality);
    if (this.causticMat) {
      this.causticMat.opacity = isLow ? 0.2 : 0.42;
    }
    for (const beam of this.sunbeams) {
      beam.mesh.visible = !isLow;
    }
    let ambientIdx = 0;
    for (const b of this.bubbles) {
      if (b.source === 'ambient') {
        b.mesh.visible = !isLow || ambientIdx < 10;
        ambientIdx++;
      }
    }
  }

  spawnBubble(x, y, z, scale = 0.7, speed = 1.4) {
    const maxBubbles = this.graphicsQuality === 'low' ? 28 : 64;
    if (this.bubbles.length >= maxBubbles) return;
    const mesh = new THREE.Mesh(this._tempBubbleGeo, this._tempBubbleMat);
    mesh.scale.setScalar(scale);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.bubbles.push({
      mesh,
      speed,
      wobblePhase: Math.random() * Math.PI * 2,
      source: 'temp',
    });
  }

  /**
   * Rebuilds visible 3D equipment meshes inside the tank whenever equipment levels change.
   */
  syncEquipment(equipment) {
    this._clearGroup(this.equipmentGroups.airStone);
    this._clearGroup(this.equipmentGroups.reefDecor);
    this._clearGroup(this.equipmentGroups.ledLamp);
    this._clearGroup(this.equipmentGroups.treasureChest);
    this._clearGroup(this.equipmentGroups.collectorCrab);
    this._clearGroup(this.equipmentGroups.heater);

    this.kelpBlades = [];
    this.crabs = [];
    this.floorObstacles = [...this.baseObstacles];
    this.swimObstacles = [...this.aquascape.getSwimObstacles()];
    this.chest = null;
    this.ledBar = null;
    this.ledStripMat = null;
    this.heaterGlowMat = null;

    this.aquascape?.setReefTier(equipment.reefDecor || 0);
    if (equipment.airStone > 0) this._buildAirStone(equipment.airStone);
    if (equipment.reefDecor > 0) this._buildReefDecor(equipment.reefDecor);
    if (equipment.ledLamp > 0) this._buildLedLamp(equipment.ledLamp);
    if (equipment.treasureChest > 0) this._buildTreasureChest(equipment.treasureChest);
    if (equipment.heater > 0) this._buildHeater(equipment.heater);
    if (equipment.collectorCrab > 0) this._buildCollectorCrabs(equipment.collectorCrab);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  _buildAirStone(tier) {
    const g = this.equipmentGroups.airStone;
    const { sandY, halfW, halfD } = TANK_BOUNDS;
    const baseX = -halfW + 1.1;
    const baseZ = -halfD + 1.0;

    // Sponge / ceramic filter tower
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x203547, roughness: 0.6, metalness: 0.3 });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x55d8ff,
      emissive: 0x0e4f6e,
      roughness: 0.85,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.35, 16), towerMat);
    base.position.set(baseX, sandY + 0.18, baseZ);
    g.add(base);
    this.floorObstacles.push({ x: baseX, z: baseZ, r: 0.72 });
    this.swimObstacles.push({ x: baseX, z: baseZ, r: 0.68, yMax: sandY + 2.4 });

    const sponge = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9 + tier * 0.25, 16), stoneMat);
    sponge.position.set(baseX, sandY + 0.75, baseZ);
    g.add(sponge);

    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 2.2 + tier * 0.4, 12),
      new THREE.MeshStandardMaterial({ color: 0x99d6eb, transparent: true, opacity: 0.7 })
    );
    pipe.position.set(baseX, sandY + 1.85, baseZ);
    g.add(pipe);

    if (tier >= 2) {
      const stone2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.22, 16), stoneMat);
      stone2.position.set(baseX + 0.95, sandY + 0.15, baseZ + 0.4);
      g.add(stone2);
      this.floorObstacles.push({ x: baseX + 0.95, z: baseZ + 0.4, r: 0.58 });
    }
    if (tier >= 3) {
      const stone3 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.22, 16), stoneMat);
      stone3.position.set(halfW - 1.3, sandY + 0.15, -halfD + 1.1);
      g.add(stone3);
      this.floorObstacles.push({ x: halfW - 1.3, z: -halfD + 1.1, r: 0.62 });
    }
  }

  _buildReefDecor(tier) {
    const g = this.equipmentGroups.reefDecor;
    const { sandY } = TANK_BOUNDS;

    // Coral mounds & branches (spaced cleanly with >= 1.0-unit corridors for collector crabs)
    const coralConfigs = [
      { x: -5.4, z: 0.55, color: 0xff5f8f, scale: 0.92 },
      { x: 3.55, z: -2.9, color: 0xff9f45, scale: 0.9 },
    ];
    if (tier >= 2) {
      coralConfigs.push({ x: 5.45, z: 1.65, color: 0xb967ff, scale: 0.92 });
    }
    if (tier >= 3) {
      coralConfigs.push({ x: 1.05, z: -3.05, color: 0x3ef0d0, scale: 0.9 });
    }

    coralConfigs.forEach((cfg) => {
      const coral = new THREE.Group();
      coral.position.set(cfg.x, sandY + 0.08, cfg.z);
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.14,
        roughness: 0.5,
      });

      for (let b = 0; b < 4; b++) {
        const branch = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 6, 10), mat);
        branch.position.set(
          Math.cos(b * 1.57) * 0.24,
          0.32,
          Math.sin(b * 1.57) * 0.24
        );
        branch.rotation.z = (b % 2 === 0 ? 1 : -1) * 0.32;
        branch.rotation.x = (b < 2 ? 1 : -1) * 0.24;
        coral.add(branch);
      }
      coral.scale.setScalar(cfg.scale);
      g.add(coral);
      this.floorObstacles.push({ x: cfg.x, z: cfg.z, r: 0.52 * cfg.scale });
    });
  }

  _buildLedLamp(tier) {
    const g = this.equipmentGroups.ledLamp;
    const { width, height } = TANK_BOUNDS;

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.72, 0.2, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x1e2c3a, metalness: 0.7, roughness: 0.25 })
    );
    housing.position.set(0, height / 2 + 0.22, 0);
    g.add(housing);

    // Brackets
    [-width * 0.32, width * 0.32].forEach((bx) => {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.26, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x3b4d5e, metalness: 0.6 })
      );
      leg.position.set(bx, height / 2 + 0.09, 0);
      g.add(leg);
    });

    this.ledStripMat = new THREE.MeshBasicMaterial({
      color: tier >= 3 ? 0x8ef7ff : tier === 2 ? 0xb4fbff : 0xe4fcff,
    });
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.66, 0.42),
      this.ledStripMat
    );
    strip.rotation.x = Math.PI / 2;
    strip.position.set(0, height / 2 + 0.11, 0);
    g.add(strip);

    // Tank overhead point light boost
    const lampLight = new THREE.PointLight(0x8beeff, 0.9 + tier * 0.45, 18);
    lampLight.position.set(0, height / 2 - 0.1, 0.5);
    g.add(lampLight);
  }

  _buildTreasureChest(tier) {
    const g = this.equipmentGroups.treasureChest;
    const { sandY } = TANK_BOUNDS;

    const chestGroup = new THREE.Group();
    chestGroup.position.set(3.2, sandY + 0.08, -0.4);
    chestGroup.rotation.y = -0.45;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4620, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd147,
      metalness: 0.85,
      roughness: 0.22,
      emissive: 0x422a00,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.75), woodMat);
    base.position.y = 0.28;
    chestGroup.add(base);

    // Gold trim bands
    [-0.36, 0.36].forEach((bx) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.79), goldMat);
      band.position.set(bx, 0.28, 0);
      chestGroup.add(band);
    });

    // Gold pile inside
    const pile = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), goldMat);
    pile.scale.set(1.25, 0.45, 0.8);
    pile.position.set(0, 0.52, 0);
    chestGroup.add(pile);

    // Hinged lid pivot at back edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.55, -0.37);
    const lidMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 1.12, 12, 1, false, 0, Math.PI),
      woodMat
    );
    lidMesh.rotation.z = Math.PI / 2;
    lidMesh.position.set(0, 0, 0.37);
    lidPivot.add(lidMesh);

    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), goldMat);
    lock.position.set(0, -0.02, 0.76);
    lidPivot.add(lock);

    chestGroup.add(lidPivot);
    const chestScale = tier >= 2 ? 1.18 : 1.0;
    chestGroup.scale.setScalar(chestScale);
    g.add(chestGroup);

    this.chest = { group: chestGroup, lidPivot, tier };
    this.floorObstacles.push({ x: 3.2, z: -0.4, r: 0.96 * chestScale });
    this.swimObstacles.push({ x: 3.2, z: -0.4, r: 0.92 * chestScale, yMax: sandY + 1.15 * chestScale });
  }

  _isSandPointBlocked(x, z, radius = 0.52) {
    for (const obs of this.floorObstacles) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.r + radius) {
        return true;
      }
    }
    return false;
  }

  _findClearSandPoint(radius = 0.52) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const x = (Math.random() - 0.5) * (TANK_BOUNDS.width - 2.2);
      const z = (Math.random() - 0.5) * (TANK_BOUNDS.depth - 2.2);
      if (!this._isSandPointBlocked(x, z, radius)) {
        return new THREE.Vector3(x, TANK_BOUNDS.sandY + 0.08, z);
      }
    }
    return new THREE.Vector3(0, TANK_BOUNDS.sandY + 0.08, 1.8);
  }

  _buildCollectorCrabs(tier) {
    const g = this.equipmentGroups.collectorCrab;
    const { sandY } = TANK_BOUNDS;
    const count = tier >= 2 ? 2 : 1;

    for (let i = 0; i < count; i++) {
      const crab = new THREE.Group();
      const shellColor = i === 0 ? 0xff4f3b : 0x3b9eff;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: shellColor,
        roughness: 0.35,
        metalness: 0.25,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0xffd15c,
        roughness: 0.3,
        metalness: 0.55,
      });
      const clawMat = new THREE.MeshStandardMaterial({
        color: 0xffaa44,
        roughness: 0.35,
      });
      const legMat = new THREE.MeshStandardMaterial({
        color: 0xd9483b,
        roughness: 0.45,
      });

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), bodyMat);
      body.scale.set(1.25, 0.65, 1.0);
      body.position.y = 0.24;
      crab.add(body);

      const shellRidge = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 16), trimMat);
      shellRidge.rotation.x = Math.PI / 2;
      shellRidge.position.y = 0.27;
      crab.add(shellRidge);

      // Eyes on short stalks
      [-0.14, 0.14].forEach((ex) => {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), legMat);
        stalk.position.set(ex, 0.38, 0.2);
        crab.add(stalk);
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.062, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        eye.position.set(ex, 0.46, 0.22);
        crab.add(eye);
        const pupil = new THREE.Mesh(
          new THREE.SphereGeometry(0.034, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0x111111 })
        );
        pupil.position.set(ex, 0.47, 0.27);
        crab.add(pupil);
      });

      // Articulated raised claws
      [-0.38, 0.38].forEach((cx) => {
        const claw = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), clawMat);
        claw.scale.set(1.15, 0.85, 1.45);
        claw.position.set(cx, 0.28, 0.3);
        crab.add(claw);
      });

      // 6 Articulated scuttling legs (3 left, 3 right)
      const legs = [];
      [-1, 1].forEach((side) => {
        [-0.14, 0.0, 0.14].forEach((lz, legIdx) => {
          const legPivot = new THREE.Group();
          legPivot.position.set(side * 0.32, 0.18, lz);
          const legSeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), legMat);
          legSeg.position.set(side * 0.11, -0.06, 0);
          legSeg.rotation.z = side * -0.45;
          legPivot.add(legSeg);
          crab.add(legPivot);
          legs.push({ pivot: legPivot, side, phase: legIdx * 1.4 + (side > 0 ? 0.7 : 0) });
        });
      });

      const startPos = this._findClearSandPoint(0.55);
      crab.position.set(startPos.x, sandY + 0.08, startPos.z);
      g.add(crab);
      this.crabs.push({
        mesh: crab,
        legs,
        radius: 0.40,
        speed: tier >= 2 ? 3.4 : 2.35,
        wanderTarget: this._findClearSandPoint(0.55),
        phase: i * 2.1,
        stuckTimer: 0,
        lastProgressX: startPos.x,
        lastProgressZ: startPos.z,
        progressTimer: 0,
        detourTimer: 0,
        orbitDir: i % 2 === 0 ? 1 : -1,
      });
    }
  }

  _buildHeater(tier) {
    const g = this.equipmentGroups.heater;
    const { halfW, halfD, sandY } = TANK_BOUNDS;

    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 2.5, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0xdcf4ff,
        transparent: true,
        opacity: 0.5,
        roughness: 0.1,
      })
    );
    tube.position.set(halfW - 0.65, sandY + 1.65, -halfD + 0.45);
    g.add(tube);
    this.floorObstacles.push({ x: tube.position.x, z: tube.position.z, r: 0.45 });
    this.swimObstacles.push({ x: tube.position.x, z: tube.position.z, r: 0.42, yMax: sandY + 3.0 });

    this.heaterGlowMat = new THREE.MeshBasicMaterial({
      color: tier >= 2 ? 0xff7730 : 0xff5a20,
    });
    const coil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.5, 10),
      this.heaterGlowMat
    );
    coil.position.copy(tube.position);
    g.add(coil);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.32, 14),
      new THREE.MeshStandardMaterial({ color: 0x1d2630, roughness: 0.4 })
    );
    cap.position.set(tube.position.x, tube.position.y + 1.25, tube.position.z);
    g.add(cap);
  }

  /**
   * Per-frame animation for water waves, bubbles, swaying kelp, treasure chest,
   * and obstacle-avoiding collector crabs.
   */
  update(dt, elapsed, { equipment, coins, onSpawnChestBonus, onCollectCoin, onAirBubbleSound }) {
    // 1. Water surface wave (throttled in Low graphics mode)
    if (this.waterSurface) {
      this._waterFrameCounter++;
      if (this.graphicsQuality !== 'low' || this._waterFrameCounter % 3 === 0) {
        const pos = this.waterSurface.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          pos.setY(i, Math.sin(x * 0.9 + elapsed * 1.9) * 0.05 + Math.cos(z * 1.1 + elapsed * 1.5) * 0.04);
        }
        pos.needsUpdate = true;
      }
    }

    // 2. Caustic drift & subtle sunbeam sway
    if (this.causticMat && this.causticMat.map) {
      this.causticMat.map.offset.x = elapsed * 0.025;
      this.causticMat.map.offset.y = Math.sin(elapsed * 0.35) * 0.05;
    }
    if (this.graphicsQuality !== 'low') {
      for (const beam of this.sunbeams) {
        beam.mesh.position.x = beam.baseX + Math.sin(elapsed * 0.45 + beam.phase) * 0.35;
        beam.mesh.rotation.z = beam.baseTilt + Math.sin(elapsed * 0.35 + beam.phase) * 0.03;
        beam.mat.opacity = 0.45 + Math.sin(elapsed * 0.8 + beam.phase) * 0.12;
      }
    }

    // 3. Air stone bubble emission + throttled bubble audio
    const bubbleRateScale = this.graphicsQuality === 'low' ? 0.45 : 1.0;
    if (equipment.airStone > 0) {
      this._airSoundTimer -= dt;
      if (this._airSoundTimer <= 0) {
        this._airSoundTimer = 1.6 + Math.random() * 1.3;
        if (onAirBubbleSound) onAirBubbleSound();
      }
      if (Math.random() < dt * (4 + equipment.airStone * 4.5) * bubbleRateScale) {
        const { halfW, halfD, sandY } = TANK_BOUNDS;
        this.spawnBubble(
          -halfW + 1.1 + (Math.random() - 0.5) * 0.35,
          sandY + 1.35,
          -halfD + 1.0 + (Math.random() - 0.5) * 0.35,
          0.5 + Math.random() * 0.7,
          1.5 + Math.random() * 0.8
        );
        if (equipment.airStone >= 3 && Math.random() < 0.45) {
          this.spawnBubble(
            halfW - 1.3 + (Math.random() - 0.5) * 0.3,
            sandY + 0.35,
            -halfD + 1.1 + (Math.random() - 0.5) * 0.3,
            0.55 + Math.random() * 0.6,
            1.45 + Math.random() * 0.8
          );
        }
      }
    }

    // 4. Update all bubbles
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.mesh.position.y += b.speed * dt;
      b.mesh.position.x += Math.sin(elapsed * 3.2 + b.wobblePhase) * 0.25 * dt;
      if (b.mesh.position.y >= TANK_BOUNDS.waterTopY - 0.08) {
        if (b.source === 'ambient') {
          this._resetAmbientBubble(b.mesh, false);
        } else {
          this.group.remove(b.mesh);
          this.bubbles.splice(i, 1);
        }
      }
    }

    // 5. GPU-swaying NaturalAquascape & gentle plant oxygen pearling bubbles
    this.aquascape?.update(dt, elapsed);
    if (this.graphicsQuality !== 'low' && equipment.reefDecor > 0 && Math.random() < dt * 1.4) {
      const side = Math.random() < 0.5 ? -4.8 : 4.8;
      this.spawnBubble(
        side + (Math.random() - 0.5) * 1.4,
        TANK_BOUNDS.sandY + 0.7 + Math.random() * 1.1,
        -2.2 + (Math.random() - 0.5) * 1.2,
        0.38,
        1.15
      );
    }

    // 6. Sunken treasure chest bonus cycle
    if (this.chest && equipment.treasureChest > 0) {
      this.chestTimer -= dt;
      if (this.chestTimer <= 0 && !this.chestOpening) {
        this.chestOpening = true;
        this.chestOpenProgress = 0;
        const pos = new THREE.Vector3(3.2, TANK_BOUNDS.sandY + 0.75, -0.4);
        onSpawnChestBonus(pos, this.chest.tier);
        this.chestTimer = this.chest.tier >= 2 ? 18.0 : 24.0;
      }

      if (this.chestOpening) {
        this.chestOpenProgress += dt * 1.4;
        const angle = Math.sin(Math.min(this.chestOpenProgress, 1) * Math.PI) * 1.15;
        this.chest.lidPivot.rotation.x = -angle;
        if (this.chestOpenProgress >= 1) {
          this.chestOpening = false;
          this.chest.lidPivot.rotation.x = 0;
        }
      }
    }

    // 7. Collector crabs scuttling smoothly around obstacles toward fallen coins
    const maxCrabX = TANK_BOUNDS.halfW - 0.72;
    const maxCrabZ = TANK_BOUNDS.halfD - 0.72;

    for (const crab of this.crabs) {
      if (crab.detourTimer > 0) {
        crab.detourTimer = Math.max(0, crab.detourTimer - dt);
      }

      let targetCoin = null;
      let bestDist = Infinity;
      if (crab.detourTimer <= 0) {
        for (const coin of coins) {
          if (coin.collected) continue;
          if (coin.mesh.position.y < TANK_BOUNDS.sandY + 1.8) {
            const d = crab.mesh.position.distanceTo(coin.mesh.position);
            if (d < bestDist) {
              bestDist = d;
              targetCoin = coin;
            }
          }
        }
      }

      const targetPos = targetCoin ? targetCoin.mesh.position : crab.wanderTarget;
      const toDx = targetPos.x - crab.mesh.position.x;
      const toDz = targetPos.z - crab.mesh.position.z;
      const dist = Math.hypot(toDx, toDz);

      if (dist > 0.26) {
        let dirX = toDx / dist;
        let dirZ = toDz / dist;

        // Smooth tangential + repulsive avoidance around floor obstacles
        for (const obs of this.floorObstacles) {
          const ox = crab.mesh.position.x - obs.x;
          const oz = crab.mesh.position.z - obs.z;
          const oDist = Math.hypot(ox, oz);
          const safeDist = obs.r + crab.radius + 0.38;
          if (oDist < safeDist && oDist > 0.0001) {
            const nx = ox / oDist;
            const nz = oz / oDist;
            const strength = (safeDist - oDist) / safeDist;
            // Choose tangent direction; commit to crab.orbitDir when approaching head-on
            const tx1 = -nz;
            const tz1 = nx;
            const dotT = tx1 * dirX + tz1 * dirZ;
            const side = Math.abs(dotT) < 0.25 ? crab.orbitDir : (dotT >= 0 ? 1 : -1);
            dirX += (nx * 1.15 + tx1 * side * 1.55) * strength;
            dirZ += (nz * 1.15 + tz1 * side * 1.55) * strength;
          }
        }

        // Also avoid colliding with sibling crab (Tier 2)
        for (const other of this.crabs) {
          if (other === crab) continue;
          const ox = crab.mesh.position.x - other.mesh.position.x;
          const oz = crab.mesh.position.z - other.mesh.position.z;
          const oDist = Math.hypot(ox, oz);
          const minSep = crab.radius + other.radius + 0.2;
          if (oDist < minSep && oDist > 0.0001) {
            const strength = (minSep - oDist) / minSep;
            dirX += (ox / oDist) * strength * 1.6;
            dirZ += (oz / oDist) * strength * 1.6;
          }
        }

        const dirLen = Math.hypot(dirX, dirZ) || 1;
        dirX /= dirLen;
        dirZ /= dirLen;

        const prevX = crab.mesh.position.x;
        const prevZ = crab.mesh.position.z;
        const step = Math.min(dist, crab.speed * dt);
        crab.mesh.position.x += dirX * step;
        crab.mesh.position.z += dirZ * step;

        // Hard circle-separation projection (2 passes) guarantees zero clipping
        for (let pass = 0; pass < 2; pass++) {
          for (const obs of this.floorObstacles) {
            const ox = crab.mesh.position.x - obs.x;
            const oz = crab.mesh.position.z - obs.z;
            const oDist = Math.hypot(ox, oz);
            const minR = obs.r + crab.radius;
            if (oDist < minR) {
              const nx = oDist > 0.0001 ? ox / oDist : 0;
              const nz = oDist > 0.0001 ? oz / oDist : 1;
              crab.mesh.position.x = obs.x + nx * minR;
              crab.mesh.position.z = obs.z + nz * minR;
            }
          }
        }

        crab.mesh.position.x = THREE.MathUtils.clamp(crab.mesh.position.x, -maxCrabX, maxCrabX);
        crab.mesh.position.z = THREE.MathUtils.clamp(crab.mesh.position.z, -maxCrabZ, maxCrabZ);
        crab.mesh.rotation.y = Math.atan2(dirX, dirZ);
        crab.mesh.position.y = TANK_BOUNDS.sandY + 0.08 + Math.abs(Math.sin(elapsed * 14 + crab.phase)) * 0.035;

        // Oscillation-proof net displacement check every 0.9s
        crab.progressTimer += dt;
        if (crab.progressTimer >= 0.9) {
          const netMoved = Math.hypot(
            crab.mesh.position.x - crab.lastProgressX,
            crab.mesh.position.z - crab.lastProgressZ
          );
          crab.lastProgressX = crab.mesh.position.x;
          crab.lastProgressZ = crab.mesh.position.z;
          crab.progressTimer = 0;
          if (netMoved < 0.35) {
            if (targetCoin && dist < 1.65) {
              onCollectCoin(targetCoin, true);
            } else {
              crab.orbitDir *= -1;
              crab.detourTimer = 1.6;
              crab.wanderTarget.copy(this._findClearSandPoint(0.65));
            }
          }
        }

        if (crab.legs) {
          for (const leg of crab.legs) {
            leg.pivot.rotation.y = Math.sin(elapsed * 18 + leg.phase) * 0.28;
          }
        }
      } else if (!targetCoin) {
        crab.stuckTimer = 0;
        crab.wanderTarget.copy(this._findClearSandPoint(0.55));
      }

      if (targetCoin) {
        const pickupDist = Math.hypot(
          targetCoin.mesh.position.x - crab.mesh.position.x,
          targetCoin.mesh.position.z - crab.mesh.position.z
        );
        if (pickupDist < 1.05) {
          crab.stuckTimer = 0;
          onCollectCoin(targetCoin, true);
        }
      }
    }
  }
}
