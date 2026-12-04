import * as THREE from 'three';
import { FISH_SPECIES, TANK_BOUNDS } from './state.js';

/**
 * Represents a single 3D fish with procedural mesh, swimming steering AI,
 * hunger/feeding loop, growth levels, and money-pooing behavior.
 */
export class FishEntity {
  constructor(scene, data) {
    this.scene = scene;
    this.id = data.id;
    this.speciesId = data.species;
    this.species = FISH_SPECIES[data.species] || FISH_SPECIES.guppy;
    this.level = data.level || 1;
    this.xp = data.xp || 0;

    // Hunger: 1.0 = completely full, 0.0 = very hungry
    this.fullness = 0.55 + Math.random() * 0.2;
    this.digestionTimers = []; // pending money drops after eating
    this.chompTimer = 0;
    this.wiggleTimer = 0;
    this.swimPhase = Math.random() * Math.PI * 2;

    this.group = new THREE.Group();
    this.tailPivot = new THREE.Group();
    this.leftFinPivot = new THREE.Group();
    this.rightFinPivot = new THREE.Group();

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
    const s = this.species;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: s.bodyColor,
      roughness: 0.32,
      metalness: 0.18,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: s.finColor,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: s.accentColor,
      roughness: 0.35,
    });

    // Species body proportions
    const bodyGeo = new THREE.SphereGeometry(0.45, 18, 14);
    if (s.id === 'angelfish' || s.id === 'discus') {
      bodyGeo.scale(0.65, 1.35, 1.1);
    } else if (s.id === 'arowana') {
      bodyGeo.scale(0.55, 0.72, 1.95);
    } else {
      bodyGeo.scale(0.62, 0.85, 1.35);
    }

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    this.group.add(body);

    // Stripes / dorsal pattern
    if (s.id === 'clownfish' || s.id === 'angelfish') {
      [-0.18, 0.16].forEach((zPos) => {
        const stripe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14),
          s.id === 'clownfish' ? finMat : finMat
        );
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(0.88, 1, s.id === 'angelfish' ? 1.55 : 1.08);
        stripe.position.z = zPos;
        this.group.add(stripe);
      });
    } else if (s.id === 'tetra') {
      const neonStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.1, 0.78),
        new THREE.MeshBasicMaterial({ color: 0x3bf8ff })
      );
      neonStripe.position.set(0, 0.04, 0.02);
      this.group.add(neonStripe);
    }

    // Dorsal fin
    const dorsalGeo = new THREE.ConeGeometry(0.18, s.id === 'angelfish' ? 0.85 : 0.42, 4);
    dorsalGeo.rotateX(-Math.PI / 3.5);
    const dorsal = new THREE.Mesh(dorsalGeo, finMat);
    dorsal.position.set(0, s.id === 'angelfish' ? 0.65 : 0.42, -0.08);
    this.group.add(dorsal);

    // Tail fin pivot at back (-Z is tail, +Z is head forward)
    const tailZ = s.id === 'arowana' ? -0.82 : -0.52;
    this.tailPivot.position.set(0, 0, tailZ);
    const tailShape = new THREE.ConeGeometry(
      s.id === 'guppy' ? 0.36 : 0.28,
      s.id === 'guppy' ? 0.56 : 0.44,
      4
    );
    tailShape.rotateX(Math.PI / 2);
    tailShape.scale(0.25, 1.1, 1.0);
    const tailMesh = new THREE.Mesh(tailShape, finMat);
    tailMesh.position.z = -0.2;
    this.tailPivot.add(tailMesh);
    this.group.add(this.tailPivot);

    // Pectoral fins
    const finGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
    finGeo.rotateZ(Math.PI / 2);
    finGeo.scale(1, 0.25, 1);

    this.leftFinPivot.position.set(-0.24, -0.05, 0.12);
    const lFin = new THREE.Mesh(finGeo, finMat);
    lFin.position.x = -0.14;
    this.leftFinPivot.add(lFin);
    this.group.add(this.leftFinPivot);

    this.rightFinPivot.position.set(0.24, -0.05, 0.12);
    const rFin = new THREE.Mesh(finGeo.clone(), finMat);
    rFin.rotation.y = Math.PI;
    rFin.position.x = 0.14;
    this.rightFinPivot.add(rFin);
    this.group.add(this.rightFinPivot);

    // Eyes on +Z head
    const eyeZ = s.id === 'arowana' ? 0.62 : 0.42;
    const eyeX = s.id === 'angelfish' ? 0.21 : 0.2;
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x11151c });

    [-eyeX, eyeX].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), whiteMat);
      eye.position.set(ex, 0.1, eyeZ);
      this.group.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), pupilMat);
      pupil.position.set(ex * 1.12, 0.1, eyeZ + 0.05);
      this.group.add(pupil);
    });

    // Subtle belly highlight
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), accentMat);
    belly.scale.set(0.75, 0.55, 1.35);
    belly.position.set(0, -0.18, 0.05);
    this.group.add(belly);
  }

  _applyLevelScale() {
    const levelBoost = 1 + Math.min(this.level - 1, 5) * 0.11;
    this.baseScale = this.species.scale * levelBoost;
    this.group.scale.setScalar(this.baseScale);
  }

  _randomTankPoint() {
    const padX = 1.15;
    const padZ = 1.05;
    return new THREE.Vector3(
      (Math.random() - 0.5) * (TANK_BOUNDS.width - padX * 2),
      TANK_BOUNDS.sandY + 0.85 + Math.random() * (TANK_BOUNDS.waterTopY - TANK_BOUNDS.sandY - 1.55),
      (Math.random() - 0.5) * (TANK_BOUNDS.depth - padZ * 2)
    );
  }

  isHungry() {
    return this.fullness < 0.82;
  }

  isVeryHungry() {
    return this.fullness < 0.28;
  }

  getTailWorldPosition() {
    const localTail = new THREE.Vector3(0, -0.06, -0.68);
    return localTail.applyMatrix4(this.group.matrixWorld);
  }

  eatPellet(pellet, digestionSpeed, onLevelUp) {
    this.fullness = Math.min(1.0, this.fullness + pellet.nutrition);
    this.chompTimer = 0.28;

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

  update(dt, elapsed, { pellets, digestionSpeed, heaterTier, onEatPellet, onPooMoney, onLevelUp }) {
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

    // Find closest food pellet if hungry
    let targetPellet = null;
    if (pellets.length > 0 && this.fullness < 0.94) {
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
    let desiredSpeed = this.species.speed * pepBoost;
    let targetPos = this.wanderTarget;

    if (targetPellet) {
      targetPos = targetPellet.mesh.position;
      desiredSpeed *= this.isHungry() ? 1.55 : 1.25;
      if (this.position.distanceTo(targetPellet.mesh.position) < 0.62 * this.baseScale + 0.18) {
        onEatPellet(this, targetPellet, (f) => onLevelUp(f));
      }
    } else {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0 || this.position.distanceTo(this.wanderTarget) < 0.9) {
        this.wanderTarget = this._randomTankPoint();
        this.wanderTimer = 2.0 + Math.random() * 3.0;
      }
    }

    // Smooth steering toward target
    const toTarget = new THREE.Vector3().subVectors(targetPos, this.position);
    if (toTarget.lengthSq() > 0.0001) {
      toTarget.normalize().multiplyScalar(desiredSpeed);
      const steerStrength = targetPellet ? 5.2 : 2.1;
      this.velocity.lerp(toTarget, Math.min(1, dt * steerStrength));
    }

    this.position.addScaledVector(this.velocity, dt);

    // Keep safely inside aquarium glass bounds
    const maxX = TANK_BOUNDS.halfW - 0.75;
    const maxZ = TANK_BOUNDS.halfD - 0.75;
    const minY = TANK_BOUNDS.sandY + 0.65;
    const maxY = TANK_BOUNDS.waterTopY - 0.5;

    if (this.position.x > maxX) { this.position.x = maxX; this.velocity.x *= -0.7; }
    if (this.position.x < -maxX) { this.position.x = -maxX; this.velocity.x *= -0.7; }
    if (this.position.z > maxZ) { this.position.z = maxZ; this.velocity.z *= -0.7; }
    if (this.position.z < -maxZ) { this.position.z = -maxZ; this.velocity.z *= -0.7; }
    if (this.position.y > maxY) { this.position.y = maxY; this.velocity.y *= -0.6; }
    if (this.position.y < minY) { this.position.y = minY; this.velocity.y *= -0.6; }

    // Orient fish smoothly along velocity (+Z forward)
    if (this.velocity.lengthSq() > 0.001) {
      const lookTarget = this.position.clone().add(this.velocity);
      const dummy = new THREE.Object3D();
      dummy.position.copy(this.position);
      dummy.lookAt(lookTarget);
      this.group.quaternion.slerp(dummy.quaternion, Math.min(1, dt * 6.5));
    }

    // Tail & fin animation
    const speedNorm = this.velocity.length();
    const wagFreq = 6.5 + speedNorm * 2.5 + (this.wiggleTimer > 0 ? 14 : 0);
    const wagAmp = 0.28 + (this.wiggleTimer > 0 ? 0.32 : 0);
    this.tailPivot.rotation.y = Math.sin(elapsed * wagFreq + this.swimPhase) * wagAmp;

    this.leftFinPivot.rotation.y = Math.sin(elapsed * 5.2 + this.swimPhase) * 0.25;
    this.rightFinPivot.rotation.y = -Math.sin(elapsed * 5.2 + this.swimPhase) * 0.25;

    // Chomp / wiggle scale pulse
    if (this.chompTimer > 0) {
      this.chompTimer = Math.max(0, this.chompTimer - dt);
      const pulse = 1 + Math.sin(this.chompTimer * 22) * 0.14;
      this.group.scale.set(this.baseScale * pulse, this.baseScale * pulse, this.baseScale * (2 - pulse));
    } else if (this.wiggleTimer > 0) {
      this.wiggleTimer = Math.max(0, this.wiggleTimer - dt);
      this.group.scale.setScalar(this.baseScale);
    } else {
      this.group.scale.setScalar(this.baseScale);
    }
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
