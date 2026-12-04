import * as THREE from 'three';
import { TANK_BOUNDS } from './state.js';

/**
 * Manages sinking food pellets, money drops (coins/gems pooed by fish),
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
    const radius = 0.1 + (foodTier - 1) * 0.02;

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 10, 10),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.45,
        emissive: color,
        emissiveIntensity: foodTier >= 4 ? 0.35 : 0.1,
      })
    );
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

  spawnMoneyDrop(pos, value, style = 'gold', lifetimeBonus = 1) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.position.x = THREE.MathUtils.clamp(group.position.x, -TANK_BOUNDS.halfW + 0.6, TANK_BOUNDS.halfW - 0.6);
    group.position.z = THREE.MathUtils.clamp(group.position.z, -TANK_BOUNDS.halfD + 0.6, TANK_BOUNDS.halfD - 0.6);

    let mesh;
    const isGem = style === 'gem' || style === 'diamond' || style === 'emerald';

    if (style === 'diamond' || style === 'gem') {
      const mat = new THREE.MeshStandardMaterial({
        color: style === 'diamond' ? 0x9cf7ff : 0x3ef0a8,
        emissive: style === 'diamond' ? 0x2a88cc : 0x0b734c,
        emissiveIntensity: 0.45,
        metalness: 0.45,
        roughness: 0.12,
      });
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
    } else if (style === 'emerald') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x38e898,
        emissive: 0x0f5c39,
        emissiveIntensity: 0.3,
        metalness: 0.75,
        roughness: 0.2,
      });
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 18), mat);
      mesh.rotation.x = Math.PI / 2;
    } else {
      const isSilver = style === 'silver';
      const mat = new THREE.MeshStandardMaterial({
        color: isSilver ? 0xdbe9f4 : 0xffd147,
        emissive: isSilver ? 0x264459 : 0x5c3c00,
        emissiveIntensity: 0.25,
        metalness: 0.85,
        roughness: 0.2,
      });
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 18), mat);
      mesh.rotation.x = Math.PI / 2;

      // Embossed center ring for classic coin look
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.025, 8, 18),
        new THREE.MeshStandardMaterial({
          color: isSilver ? 0xffffff : 0xffe885,
          metalness: 0.9,
          roughness: 0.15,
        })
      );
      rim.position.z = 0.04;
      group.add(rim);
    }

    group.add(mesh);

    // Invisible generous hitbox sphere for effortless mouse clicking!
    const hitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    group.add(hitbox);

    this.scene.add(group);

    const coin = {
      mesh: group,
      hitbox,
      value: Math.round(value),
      isGem,
      vy: 0.45, // initial little pop upward when pooed!
      vx: (Math.random() - 0.5) * 0.45,
      vz: (Math.random() - 0.5) * 0.45,
      rotSpeed: 2.2 + Math.random() * 1.3,
      life: 14 * lifetimeBonus,
      maxLife: 14 * lifetimeBonus,
      collected: false,
      hovered: false,
    };
    hitbox.userData.coinRef = coin;
    this.coins.push(coin);
    return coin;
  }

  spawnBurst(pos, color = 0xffd147, count = 8) {
    const geo = new THREE.SphereGeometry(0.06, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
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
  }

  removeCoin(coin) {
    coin.collected = true;
    this.scene.remove(coin.mesh);
  }

  update(dt, elapsed, magnetTargetWorld, coinMagnetTier) {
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
        this.pellets.splice(i, 1);
      }
    }

    // 2. Update money drops
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.collected) {
        this.coins.splice(i, 1);
        continue;
      }

      c.life -= dt;
      c.mesh.rotation.y += c.rotSpeed * dt;

      // Magnetic pull when Tier 3 Money Magnet is active
      if (coinMagnetTier >= 3 && magnetTargetWorld) {
        const d = c.mesh.position.distanceTo(magnetTargetWorld);
        if (d < 3.5) {
          const pull = new THREE.Vector3().subVectors(magnetTargetWorld, c.mesh.position).normalize();
          c.mesh.position.addScaledVector(pull, dt * 8.5);
        }
      }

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
        // Gentle bob on sandbed
        c.mesh.position.y = floorY + Math.sin(elapsed * 3 + i) * 0.04;
      }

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
        this.particles.splice(i, 1);
      }
    }
  }
}
