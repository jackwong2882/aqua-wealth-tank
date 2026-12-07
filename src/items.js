import * as THREE from 'three';
import { TANK_BOUNDS } from './state.js';

const SHARED_ITEM_GEOS = {
  pellet: new THREE.SphereGeometry(0.11, 10, 10),
  coinCylinder: new THREE.CylinderGeometry(0.3, 0.3, 0.082, 22),
  coinFace: new THREE.CircleGeometry(0.285, 22),
  coinHalo: new THREE.PlaneGeometry(0.95, 0.95),
  gemOct: new THREE.OctahedronGeometry(0.34, 0),
  hitbox: new THREE.SphereGeometry(0.58, 8, 8),
  particle: new THREE.SphereGeometry(0.06, 6, 6),
};

const SHARED_HITBOX_MAT = new THREE.MeshBasicMaterial({ visible: false });

function createCoinFaceTexture(bgInner, bgMid, bgOuter, textColor, strokeColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(54, 48, 8, 64, 64, 62);
  grad.addColorStop(0, bgInner);
  grad.addColorStop(0.65, bgMid);
  grad.addColorStop(1, bgOuter);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Outer & inner bright minted rings
  ctx.strokeStyle = bgInner;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 47, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp bold "$" symbol
  ctx.font = '900 72px "Segoe UI", system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = strokeColor;
  ctx.strokeText('$', 64, 67);
  ctx.fillStyle = textColor;
  ctx.fillText('$', 64, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowHaloTexture(innerRgba) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.5, innerRgba.replace(/[\d.]+\)$/, '0.28)'));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGemDollarBadgeTexture(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '900 44px "Segoe UI", system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(5, 22, 40, 0.88)';
  ctx.strokeText('$', 32, 34);
  ctx.fillStyle = color;
  ctx.fillText('$', 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const COIN_FACE_TEXTURES = {
  gold: createCoinFaceTexture('#fffbe0', '#ffd94a', '#e89d0c', '#fffef0', '#8f5200'),
  silver: createCoinFaceTexture('#ffffff', '#e4f4ff', '#8fb6d1', '#ffffff', '#2d5370'),
  emerald: createCoinFaceTexture('#dcfff0', '#48f5a8', '#0d995c', '#f5fffb', '#074f30'),
};

const HALO_SPRITE_MATS = {
  gold: new THREE.SpriteMaterial({
    map: createGlowHaloTexture('rgba(255, 228, 102, 0.78)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  silver: new THREE.SpriteMaterial({
    map: createGlowHaloTexture('rgba(205, 240, 255, 0.72)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  gem: new THREE.SpriteMaterial({
    map: createGlowHaloTexture('rgba(95, 252, 228, 0.85)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
};

const GEM_DOLLAR_SPRITE_MATS = {
  gem: new THREE.SpriteMaterial({ map: createGemDollarBadgeTexture('#a8ffdf'), transparent: true, depthTest: false }),
  diamond: new THREE.SpriteMaterial({ map: createGemDollarBadgeTexture('#d4f9ff'), transparent: true, depthTest: false }),
};

const COIN_EDGE_MATERIALS = {
  gold: new THREE.MeshStandardMaterial({ color: 0xffd245, emissive: 0x6b4500, emissiveIntensity: 0.4, metalness: 0.75, roughness: 0.18 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xdfeffa, emissive: 0x2d4e66, emissiveIntensity: 0.38, metalness: 0.78, roughness: 0.16 }),
  emerald: new THREE.MeshStandardMaterial({ color: 0x42f09f, emissive: 0x105c38, emissiveIntensity: 0.42, metalness: 0.72, roughness: 0.18 }),
};

const COIN_FACE_MATERIALS = {
  gold: new THREE.MeshStandardMaterial({ map: COIN_FACE_TEXTURES.gold, emissiveMap: COIN_FACE_TEXTURES.gold, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.5, roughness: 0.16 }),
  silver: new THREE.MeshStandardMaterial({ map: COIN_FACE_TEXTURES.silver, emissiveMap: COIN_FACE_TEXTURES.silver, emissive: 0xffffff, emissiveIntensity: 0.44, metalness: 0.5, roughness: 0.16 }),
  emerald: new THREE.MeshStandardMaterial({ map: COIN_FACE_TEXTURES.emerald, emissiveMap: COIN_FACE_TEXTURES.emerald, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.5, roughness: 0.16 }),
};

const GEM_MATERIALS = {
  gem: new THREE.MeshStandardMaterial({
    color: 0x4bf7b8,
    emissive: 0x17a674,
    emissiveIntensity: 0.65,
    metalness: 0.35,
    roughness: 0.1,
  }),
  diamond: new THREE.MeshStandardMaterial({
    color: 0xaaf8ff,
    emissive: 0x3da8e6,
    emissiveIntensity: 0.72,
    metalness: 0.35,
    roughness: 0.08,
  }),
};

/**
 * Manages sinking food pellets, bright luminous money drops ($ coins & gems),
 * and quick 3D pop/sparkle particles.
 */
export class ItemManager {
  constructor(scene) {
    this.scene = scene;
    this.pellets = [];
    this.coins = [];
    this.particles = [];
  }

  spawnFoodPellet(pos, foodTier) {
    const colors = [0xd4944a, 0xff7e47, 0x4be37b, 0xffd147];
    const color = colors[Math.min(foodTier - 1, colors.length - 1)];
    const scale = 0.9 + (foodTier - 1) * 0.2;

    const mesh = new THREE.Mesh(
      SHARED_ITEM_GEOS.pellet,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.45,
        emissive: color,
        emissiveIntensity: foodTier >= 4 ? 0.35 : 0.1,
      })
    );
    mesh.scale.setScalar(scale);
    mesh.position.copy(pos);
    mesh.position.x = THREE.MathUtils.clamp(mesh.position.x, -TANK_BOUNDS.halfW + 0.4, TANK_BOUNDS.halfW - 0.4);
    mesh.position.z = THREE.MathUtils.clamp(mesh.position.z, -TANK_BOUNDS.halfD + 0.4, TANK_BOUNDS.halfD - 0.4);
    mesh.position.y = THREE.MathUtils.clamp(mesh.position.y, TANK_BOUNDS.sandY + 0.5, TANK_BOUNDS.waterTopY - 0.15);

    this.scene.add(mesh);

    const pellet = {
      mesh,
      sinkSpeed: 0.72 + Math.random() * 0.25,
      wobblePhase: Math.random() * Math.PI * 2,
      nutrition: 0.34 + (foodTier - 1) * 0.08,
      valueMultiplier: 1 + (foodTier - 1) * 0.28,
      life: 16,
      eaten: false,
    };
    this.pellets.push(pellet);
    return pellet;
  }

  spawnMoneyDrop(pos, value, style = 'gold', lifetimeBonus = 1, initialVel = null) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.position.x = THREE.MathUtils.clamp(group.position.x, -TANK_BOUNDS.halfW + 0.6, TANK_BOUNDS.halfW - 0.6);
    group.position.z = THREE.MathUtils.clamp(group.position.z, -TANK_BOUNDS.halfD + 0.6, TANK_BOUNDS.halfD - 0.6);

    const isGem = style === 'gem' || style === 'diamond' || style === 'emerald';

    if (style === 'diamond' || style === 'gem') {
      const gemMesh = new THREE.Mesh(SHARED_ITEM_GEOS.gemOct, GEM_MATERIALS[style]);
      group.add(gemMesh);

      const halo = new THREE.Sprite(HALO_SPRITE_MATS.gem);
      halo.scale.setScalar(1.1);
      group.add(halo);

      const badge = new THREE.Sprite(GEM_DOLLAR_SPRITE_MATS[style]);
      badge.scale.setScalar(0.36);
      badge.position.y = 0.44;
      group.add(badge);
    } else {
      const matKey = style === 'silver' ? 'silver' : style === 'emerald' ? 'emerald' : 'gold';
      const coinMesh = new THREE.Mesh(SHARED_ITEM_GEOS.coinCylinder, COIN_EDGE_MATERIALS[matKey]);
      coinMesh.rotation.x = Math.PI / 2;
      group.add(coinMesh);

      // Upright "$" faces on both front and back (non-rotated UV orientation)
      const faceMat = COIN_FACE_MATERIALS[matKey];
      const frontFace = new THREE.Mesh(SHARED_ITEM_GEOS.coinFace, faceMat);
      frontFace.position.z = 0.043;
      group.add(frontFace);

      const backFace = new THREE.Mesh(SHARED_ITEM_GEOS.coinFace, faceMat);
      backFace.position.z = -0.043;
      backFace.rotation.y = Math.PI;
      group.add(backFace);

      const haloKey = matKey === 'silver' ? 'silver' : matKey === 'emerald' ? 'gem' : 'gold';
      const halo = new THREE.Sprite(HALO_SPRITE_MATS[haloKey]);
      halo.scale.setScalar(1.0);
      group.add(halo);
    }

    const hitbox = new THREE.Mesh(SHARED_ITEM_GEOS.hitbox, SHARED_HITBOX_MAT);
    group.add(hitbox);

    this.scene.add(group);

    const coin = {
      mesh: group,
      hitbox,
      value: Math.max(1, Math.round(value)),
      isGem,
      vy: initialVel?.vy ?? 0.45,
      vx: initialVel?.vx ?? (Math.random() - 0.5) * 0.45,
      vz: initialVel?.vz ?? (Math.random() - 0.5) * 0.45,
      rotSpeed: 2.0 + Math.random() * 1.1,
      life: 15 * lifetimeBonus,
      maxLife: 15 * lifetimeBonus,
      collected: false,
      hovered: false,
    };
    hitbox.userData.coinRef = coin;
    this.coins.push(coin);
    return coin;
  }

  spawnBurst(pos, color = 0xffd147, count = 8) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const m = new THREE.Mesh(SHARED_ITEM_GEOS.particle, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.2,
          Math.random() * 2.6 + 0.4,
          (Math.random() - 0.5) * 3.2
        ),
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.65,
      });
    }
  }

  removePellet(pellet) {
    pellet.eaten = true;
    this.scene.remove(pellet.mesh);
    pellet.mesh.material?.dispose();
  }

  removeCoin(coin) {
    coin.collected = true;
    this.scene.remove(coin.mesh);
  }

  update(dt, elapsed, floorObstacles = []) {
    // 1. Update food pellets
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      if (p.eaten) {
        this.pellets.splice(i, 1);
        continue;
      }

      p.life -= dt;
      if (p.mesh.position.y > TANK_BOUNDS.sandY + 0.22) {
        p.mesh.position.y -= p.sinkSpeed * dt;
        p.mesh.position.x += Math.sin(elapsed * 2.5 + p.wobblePhase) * 0.18 * dt;
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material?.dispose();
        this.pellets.splice(i, 1);
      }
    }

    // 2. Update money drops
    const maxCoinX = TANK_BOUNDS.halfW - 0.55;
    const maxCoinZ = TANK_BOUNDS.halfD - 0.55;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.collected) {
        this.coins.splice(i, 1);
        continue;
      }

      c.life -= dt;
      c.mesh.rotation.y += c.rotSpeed * dt;

      // Gravity / water drag settling to sandbed
      const floorY = TANK_BOUNDS.sandY + 0.36;
      if (c.mesh.position.y > floorY || c.vy > 0) {
        c.vy -= 1.8 * dt;
        c.vy = Math.max(c.vy, -1.05);
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.z += c.vz * dt;
        c.vx *= 0.96;
        c.vz *= 0.96;
        if (c.mesh.position.y <= floorY) {
          c.mesh.position.y = floorY;
          c.vy = 0;
        }
      } else {
        c.mesh.position.y = floorY + Math.sin(elapsed * 3 + i) * 0.04;
      }

      // Slide coins out of floor obstacles (Treasure Chest, Air Stone, Corals) so crabs never get blocked
      if (floorObstacles.length > 0 && c.mesh.position.y < TANK_BOUNDS.sandY + 1.1) {
        for (const obs of floorObstacles) {
          const ox = c.mesh.position.x - obs.x;
          const oz = c.mesh.position.z - obs.z;
          const oDist = Math.hypot(ox, oz);
          const minDist = obs.r + 0.36;
          if (oDist < minDist) {
            const nx = oDist > 0.0001 ? ox / oDist : 0;
            const nz = oDist > 0.0001 ? oz / oDist : 1;
            c.mesh.position.x = obs.x + nx * minDist;
            c.mesh.position.z = obs.z + nz * minDist;
          }
        }
      }

      c.mesh.position.x = THREE.MathUtils.clamp(c.mesh.position.x, -maxCoinX, maxCoinX);
      c.mesh.position.z = THREE.MathUtils.clamp(c.mesh.position.z, -maxCoinZ, maxCoinZ);

      // Blink warning when almost expired
      if (c.life < 3.2) {
        const blink = Math.sin(elapsed * 18) > 0 ? 1.0 : 0.45;
        c.mesh.scale.setScalar(blink);
      } else if (c.hovered) {
        c.mesh.scale.setScalar(1.25);
      } else {
        c.mesh.scale.setScalar(1.0);
      }

      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // 3. Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.vel.multiplyScalar(0.94);
      pt.mesh.material.opacity = Math.max(0, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(Math.max(0.1, pt.life / pt.maxLife));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }
}
