import * as THREE from 'three';
import { FISH_SPECIES, TANK_BOUNDS } from './state.js';

// Shared geometries & scratch math objects to prevent per-frame GC spikes up to 48 fish
const SHARED_GEOS = {
  body: new THREE.SphereGeometry(0.45, 18, 14),
  stripe: new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14),
  neonStripe: new THREE.BoxGeometry(0.56, 0.1, 0.78),
  dorsalDefault: new THREE.ConeGeometry(0.18, 0.42, 4),
  dorsalAngel: new THREE.ConeGeometry(0.18, 0.85, 4),
  tailDefault: new THREE.ConeGeometry(0.28, 0.44, 4),
  tailGuppy: new THREE.ConeGeometry(0.36, 0.56, 4),
  pectoralFin: new THREE.ConeGeometry(0.14, 0.34, 4),
  eyeWhite: new THREE.SphereGeometry(0.115, 10, 10),
  eyePupil: new THREE.SphereGeometry(0.062, 8, 8),
  eyeSparkle: new THREE.SphereGeometry(0.024, 6, 6),
  mouth: new THREE.TorusGeometry(0.08, 0.028, 8, 14),
  cheek: new THREE.SphereGeometry(0.055, 8, 8),
  belly: new THREE.SphereGeometry(0.24, 10, 10),
  hitbox: new THREE.SphereGeometry(0.68, 8, 8),
  selectionRing: new THREE.TorusGeometry(0.76, 0.036, 10, 28),
};

// Pre-orient shared directional cones once
SHARED_GEOS.dorsalDefault.rotateX(-Math.PI / 3.5);
SHARED_GEOS.dorsalAngel.rotateX(-Math.PI / 3.5);
SHARED_GEOS.tailDefault.rotateX(Math.PI / 2);
SHARED_GEOS.tailDefault.scale(0.25, 1.1, 1.0);
SHARED_GEOS.tailGuppy.rotateX(Math.PI / 2);
SHARED_GEOS.tailGuppy.scale(0.25, 1.1, 1.0);
SHARED_GEOS.pectoralFin.rotateZ(Math.PI / 2);
SHARED_GEOS.pectoralFin.scale(1, 0.25, 1);

const SHARED_MATS = {
  eyeWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  eyePupil: new THREE.MeshBasicMaterial({ color: 0x11151c }),
  neonStripe: new THREE.MeshBasicMaterial({ color: 0x3bf8ff }),
  cheek: new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.72 }),
  mouth: new THREE.MeshStandardMaterial({ color: 0xff92a5, roughness: 0.45 }),
  hitbox: new THREE.MeshBasicMaterial({ visible: false }),
};

const _SICK_GREEN = new THREE.Color(0x9ee88d);
const _HIGHLIGHT_EMISSIVE = new THREE.Color(0x28c7ff);
const _ZERO_EMISSIVE = new THREE.Color(0x000000);

const _tmpToTarget = new THREE.Vector3();
const _tmpCohesion = new THREE.Vector3();
const _tmpSep = new THREE.Vector3();
const _tmpAlign = new THREE.Vector3();
const _tmpDiff = new THREE.Vector3();
const _tmpLookTarget = new THREE.Vector3();
const _tmpDummy = new THREE.Object3D();
const _tmpTailLocal = new THREE.Vector3();

/**
 * Represents a single 3D fish with procedural cute/goofy mesh, swimming & schooling AI,
 * bottom resting, size-based agility, sick-green hunger visual, and selection highlight.
 */
export class FishEntity {
  constructor(scene, data) {
    this.scene = scene;
    this.id = data.id;
    this.speciesId = data.species;
    this.species = FISH_SPECIES[data.species] || FISH_SPECIES.guppy;
    this.level = data.level || 1;
    this.xp = data.xp || 0;
    this.ageSec = Math.max(0, Number(data.ageSec) || 0);

    // Hunger: 1.0 = completely full, 0.0 = very hungry
    this.fullness = 0.55 + Math.random() * 0.25;
    this.digestionTimers = [];
    this.chompTimer = 0;
    this.wiggleTimer = 0;
    this.swimPhase = Math.random() * Math.PI * 2;
    this.selected = false;

    // ~70% of fish naturally school with same species; ~30% roam freely
    this.isSchooler = Math.random() < 0.7;
    this.behavior = 'wander'; // 'wander' | 'rest'
    this.restTimer = 0;
    this.restCooldown = 5 + Math.random() * 10;

    this.group = new THREE.Group();
    this.tailPivot = new THREE.Group();
    this.leftFinPivot = new THREE.Group();
    this.rightFinPivot = new THREE.Group();
    this.mouthMesh = null;
    this.selectionRing = null;
    this.hitbox = null;

    this.baseBodyColor = new THREE.Color(this.species.bodyColor);
    this.baseFinColor = new THREE.Color(this.species.finColor);
    this.baseAccentColor = new THREE.Color(this.species.accentColor);
    this._ownedMaterials = [];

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
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: s.bodyColor,
      roughness: 0.3,
      metalness: 0.14,
    });
    this.finMat = new THREE.MeshStandardMaterial({
      color: s.finColor,
      roughness: 0.38,
      metalness: 0.08,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: s.accentColor,
      roughness: 0.35,
    });
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ef8ff,
      transparent: true,
      opacity: 0.88,
    });
    this._ownedMaterials.push(this.bodyMat, this.finMat, this.accentMat, this.ringMat);

    // Chubby cute body proportions
    const body = new THREE.Mesh(SHARED_GEOS.body, this.bodyMat);
    if (s.id === 'angelfish' || s.id === 'discus') {
      body.scale.set(0.68, 1.32, 1.1);
    } else if (s.id === 'arowana') {
      body.scale.set(0.58, 0.74, 1.92);
    } else {
      body.scale.set(0.68, 0.88, 1.32);
    }
    body.castShadow = true;
    this.group.add(body);

    // Stripes / dorsal markings
    if (s.id === 'clownfish' || s.id === 'angelfish') {
      [-0.18, 0.16].forEach((zPos) => {
        const stripe = new THREE.Mesh(SHARED_GEOS.stripe, this.finMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(0.92, 1, s.id === 'angelfish' ? 1.52 : 1.08);
        stripe.position.z = zPos;
        this.group.add(stripe);
      });
    } else if (s.id === 'tetra') {
      const neonStripe = new THREE.Mesh(SHARED_GEOS.neonStripe, SHARED_MATS.neonStripe);
      neonStripe.position.set(0, 0.04, 0.02);
      this.group.add(neonStripe);
    }

    // Dorsal fin
    const dorsal = new THREE.Mesh(
      s.id === 'angelfish' ? SHARED_GEOS.dorsalAngel : SHARED_GEOS.dorsalDefault,
      this.finMat
    );
    dorsal.position.set(0, s.id === 'angelfish' ? 0.65 : 0.42, -0.08);
    this.group.add(dorsal);

    // Tail fin pivot at back (-Z is tail, +Z is head forward)
    const tailZ = s.id === 'arowana' ? -0.82 : -0.52;
    this.tailPivot.position.set(0, 0, tailZ);
    const tailMesh = new THREE.Mesh(
      s.id === 'guppy' ? SHARED_GEOS.tailGuppy : SHARED_GEOS.tailDefault,
      this.finMat
    );
    tailMesh.position.z = -0.2;
    this.tailPivot.add(tailMesh);
    this.group.add(this.tailPivot);

    // Pectoral fins
    this.leftFinPivot.position.set(-0.26, -0.05, 0.12);
    const lFin = new THREE.Mesh(SHARED_GEOS.pectoralFin, this.finMat);
    lFin.position.x = -0.14;
    this.leftFinPivot.add(lFin);
    this.group.add(this.leftFinPivot);

    this.rightFinPivot.position.set(0.26, -0.05, 0.12);
    const rFin = new THREE.Mesh(SHARED_GEOS.pectoralFin, this.finMat);
    rFin.rotation.y = Math.PI;
    rFin.position.x = 0.14;
    this.rightFinPivot.add(rFin);
    this.group.add(this.rightFinPivot);

    // Cute & slightly goofy big eyes + sparkle dots on +Z head
    const eyeZ = s.id === 'arowana' ? 0.62 : 0.4;
    const eyeX = s.id === 'angelfish' ? 0.22 : 0.21;

    [-eyeX, eyeX].forEach((ex, idx) => {
      const eye = new THREE.Mesh(SHARED_GEOS.eyeWhite, SHARED_MATS.eyeWhite);
      eye.position.set(ex, 0.12, eyeZ);
      this.group.add(eye);

      // Slight cross-eyed / asymmetrical cute pupil touch
      const pupil = new THREE.Mesh(SHARED_GEOS.eyePupil, SHARED_MATS.eyePupil);
      pupil.position.set(ex * 1.1, 0.12 + (idx === 0 ? 0.01 : -0.005), eyeZ + 0.068);
      this.group.add(pupil);

      const sparkle = new THREE.Mesh(SHARED_GEOS.eyeSparkle, SHARED_MATS.eyeWhite);
      sparkle.position.set(ex * 1.18, 0.15, eyeZ + 0.1);
      this.group.add(sparkle);

      const cheek = new THREE.Mesh(SHARED_GEOS.cheek, SHARED_MATS.cheek);
      cheek.scale.set(0.7, 0.55, 0.7);
      cheek.position.set(ex * 1.12, -0.04, eyeZ - 0.04);
      this.group.add(cheek);
    });

    // Cute rounded pouty mouth at +Z tip
    const mouthZ = s.id === 'arowana' ? 0.85 : 0.58;
    this.mouthMesh = new THREE.Mesh(SHARED_GEOS.mouth, SHARED_MATS.mouth);
    this.mouthMesh.position.set(0, -0.05, mouthZ);
    this.group.add(this.mouthMesh);

    // Subtle belly highlight
    const belly = new THREE.Mesh(SHARED_GEOS.belly, this.accentMat);
    belly.scale.set(0.75, 0.55, 1.35);
    belly.position.set(0, -0.18, 0.05);
    this.group.add(belly);

    // Selection highlight ring (visible only when selected in inspector)
    this.selectionRing = new THREE.Mesh(SHARED_GEOS.selectionRing, this.ringMat);
    this.selectionRing.rotation.x = Math.PI / 2;
    this.selectionRing.visible = false;
    this.group.add(this.selectionRing);

    // Click hitbox for inspecting & selling fish
    this.hitbox = new THREE.Mesh(SHARED_GEOS.hitbox, SHARED_MATS.hitbox);
    this.hitbox.userData.fishRef = this;
    this.group.add(this.hitbox);
  }

  _applyLevelScale() {
    const levelBoost = 1 + Math.min(this.level - 1, 5) * 0.11;
    this.baseScale = this.species.scale * levelBoost;
    this.group.scale.setScalar(this.baseScale);
  }

  setSelected(isSelected) {
    this.selected = Boolean(isSelected);
    if (this.selectionRing) {
      this.selectionRing.visible = this.selected;
    }
    this.bodyMat.emissive.copy(this.selected ? _HIGHLIGHT_EMISSIVE : _ZERO_EMISSIVE);
    this.bodyMat.emissiveIntensity = this.selected ? 0.38 : 0;
  }

  _randomTankPoint(nearBottom = false) {
    const padX = 1.15;
    const padZ = 1.05;
    const y = nearBottom
      ? TANK_BOUNDS.sandY + 0.58 + Math.random() * 0.55
      : TANK_BOUNDS.sandY + 0.9 + Math.random() * (TANK_BOUNDS.waterTopY - TANK_BOUNDS.sandY - 1.6);
    return new THREE.Vector3(
      (Math.random() - 0.5) * (TANK_BOUNDS.width - padX * 2),
      y,
      (Math.random() - 0.5) * (TANK_BOUNDS.depth - padZ * 2)
    );
  }

  isHungry() {
    return this.fullness < 0.82;
  }

  isVeryHungry() {
    return this.fullness < 0.32;
  }

  getTailWorldPosition() {
    _tmpTailLocal.set(0, -0.06, -0.68);
    return _tmpTailLocal.applyMatrix4(this.group.matrixWorld).clone();
  }

  eatPellet(pellet, digestionSpeed, onLevelUp) {
    this.fullness = Math.min(1.0, this.fullness + pellet.nutrition);
    this.chompTimer = 0.28;
    this.behavior = 'wander';
    this.restTimer = 0;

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

  update(dt, elapsed, { pellets, allFish, digestionSpeed, heaterTier, onEatPellet, onPooMoney, onLevelUp }) {
    this.ageSec += dt;

    // Hunger slowly drains
    const drainRate = 0.022;
    this.fullness = Math.max(0.05, this.fullness - drainRate * dt);

    // Sickly light-green tint when very hungry (< 0.32) — no meat icon!
    if (this.fullness < 0.32) {
      const sickFactor = Math.min(1, (0.32 - this.fullness) / 0.24);
      this.bodyMat.color.copy(this.baseBodyColor).lerp(_SICK_GREEN, sickFactor * 0.72);
      this.finMat.color.copy(this.baseFinColor).lerp(_SICK_GREEN, sickFactor * 0.5);
      this.accentMat.color.copy(this.baseAccentColor).lerp(_SICK_GREEN, sickFactor * 0.45);
    } else {
      this.bodyMat.color.copy(this.baseBodyColor);
      this.finMat.color.copy(this.baseFinColor);
      this.accentMat.color.copy(this.baseAccentColor);
    }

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
    const agility = this.species.agility || 1.0;
    let desiredSpeed = this.species.speed * pepBoost;
    let targetPos = this.wanderTarget;

    if (targetPellet) {
      this.behavior = 'wander';
      this.restTimer = 0;
      targetPos = targetPellet.mesh.position;
      desiredSpeed *= this.isHungry() ? 1.52 : 1.24;
      if (this.position.distanceTo(targetPellet.mesh.position) < 0.62 * this.baseScale + 0.18) {
        onEatPellet(this, targetPellet, (f) => onLevelUp(f));
      }
    } else if (this.behavior === 'rest') {
      this.restTimer -= dt;
      desiredSpeed *= 0.22;
      if (this.restTimer <= 0 || this.isVeryHungry()) {
        this.behavior = 'wander';
        this.restCooldown = 8 + Math.random() * 14;
        this.wanderTarget = this._randomTankPoint(false);
        this.wanderTimer = 2.0 + Math.random() * 2.5;
      }
    } else {
      this.restCooldown -= dt;
      this.wanderTimer -= dt;

      // Occasional calm bottom rest for non-hungry fish
      if (this.restCooldown <= 0 && this.fullness > 0.4 && Math.random() < 0.45) {
        this.behavior = 'rest';
        this.restTimer = 3.2 + Math.random() * 3.5;
        this.wanderTarget = this._randomTankPoint(true);
      } else if (this.wanderTimer <= 0 || this.position.distanceTo(this.wanderTarget) < 0.95) {
        this.wanderTarget = this._randomTankPoint(false);
        // Smaller fish change direction more frequently; large fish glide longer arcs
        this.wanderTimer = (2.2 + Math.random() * 2.8) / agility;
      }
    }

    // Smooth steering toward target
    _tmpToTarget.subVectors(targetPos, this.position);
    if (_tmpToTarget.lengthSq() > 0.0001) {
      _tmpToTarget.normalize().multiplyScalar(desiredSpeed);
    }

    // Partial same-species schooling (~70% of fish stay loosely grouped when wandering)
    if (!targetPellet && this.behavior === 'wander' && this.isSchooler && allFish && allFish.length > 1) {
      _tmpCohesion.set(0, 0, 0);
      _tmpSep.set(0, 0, 0);
      _tmpAlign.set(0, 0, 0);
      let mateCount = 0;

      for (const other of allFish) {
        if (other === this) continue;
        const distSq = this.position.distanceToSquared(other.position);
        if (distSq < 1.15 && distSq > 0.0001) {
          _tmpDiff.subVectors(this.position, other.position).normalize().divideScalar(Math.max(0.35, Math.sqrt(distSq)));
          _tmpSep.add(_tmpDiff);
        }
        if (other.speciesId === this.speciesId && other.isSchooler && distSq < 14.5) {
          _tmpCohesion.add(other.position);
          _tmpAlign.add(other.velocity);
          mateCount++;
        }
      }

      if (mateCount > 0) {
        _tmpCohesion.divideScalar(mateCount).sub(this.position);
        if (_tmpCohesion.lengthSq() > 0.001) {
          _tmpCohesion.normalize().multiplyScalar(desiredSpeed * 0.55);
          _tmpToTarget.lerp(_tmpCohesion, 0.28);
        }
        _tmpAlign.divideScalar(mateCount);
        if (_tmpAlign.lengthSq() > 0.001) {
          _tmpAlign.normalize().multiplyScalar(desiredSpeed);
          _tmpToTarget.lerp(_tmpAlign, 0.18);
        }
      }

      if (_tmpSep.lengthSq() > 0.0001) {
        _tmpToTarget.addScaledVector(_tmpSep, 1.35);
      }
    }

    const baseSteer = targetPellet ? 5.2 : 2.0 * agility;
    this.velocity.lerp(_tmpToTarget, Math.min(1, dt * baseSteer));
    this.position.addScaledVector(this.velocity, dt);

    // Keep safely inside aquarium glass bounds
    const maxX = TANK_BOUNDS.halfW - 0.75;
    const maxZ = TANK_BOUNDS.halfD - 0.75;
    const minY = TANK_BOUNDS.sandY + 0.55;
    const maxY = TANK_BOUNDS.waterTopY - 0.5;

    if (this.position.x > maxX) { this.position.x = maxX; this.velocity.x *= -0.7; }
    if (this.position.x < -maxX) { this.position.x = -maxX; this.velocity.x *= -0.7; }
    if (this.position.z > maxZ) { this.position.z = maxZ; this.velocity.z *= -0.7; }
    if (this.position.z < -maxZ) { this.position.z = -maxZ; this.velocity.z *= -0.7; }
    if (this.position.y > maxY) { this.position.y = maxY; this.velocity.y *= -0.6; }
    if (this.position.y < minY) { this.position.y = minY; this.velocity.y *= -0.6; }

    // Orient fish smoothly along velocity (+Z forward), slower turn rate for big fish
    if (this.velocity.lengthSq() > 0.001) {
      _tmpLookTarget.copy(this.position).add(this.velocity);
      _tmpDummy.position.copy(this.position);
      _tmpDummy.lookAt(_tmpLookTarget);
      const turnRate = targetPellet ? 7.5 : 5.2 * agility;
      this.group.quaternion.slerp(_tmpDummy.quaternion, Math.min(1, dt * turnRate));
    }

    // Tail & fin animation scaled by fish size (small = lively fast, large = calm slow)
    const speedNorm = this.velocity.length();
    const wagFreqMult = this.species.wagFreqMult || 1.0;
    const wagAmpMult = this.species.wagAmpMult || 1.0;
    const wagFreq = (5.8 + speedNorm * 2.3) * wagFreqMult + (this.wiggleTimer > 0 ? 13 : 0);
    const wagAmp = (0.26 * wagAmpMult) + (this.wiggleTimer > 0 ? 0.3 : 0);
    this.tailPivot.rotation.y = Math.sin(elapsed * wagFreq + this.swimPhase) * wagAmp;

    const finFreq = 4.8 * wagFreqMult;
    this.leftFinPivot.rotation.y = Math.sin(elapsed * finFreq + this.swimPhase) * 0.25;
    this.rightFinPivot.rotation.y = -Math.sin(elapsed * finFreq + this.swimPhase) * 0.25;

    // Selection ring pulse
    if (this.selected && this.selectionRing) {
      this.selectionRing.rotation.z = elapsed * 1.4;
      const ringPulse = 1 + Math.sin(elapsed * 4.5) * 0.06;
      this.selectionRing.scale.setScalar(ringPulse);
    }

    // Chomp / cute mouth pulse
    if (this.chompTimer > 0) {
      this.chompTimer = Math.max(0, this.chompTimer - dt);
      const pulse = 1 + Math.sin(this.chompTimer * 22) * 0.14;
      this.group.scale.set(this.baseScale * pulse, this.baseScale * pulse, this.baseScale * (2 - pulse));
      if (this.mouthMesh) {
        this.mouthMesh.scale.setScalar(1 + Math.sin(this.chompTimer * 25) * 0.45);
      }
    } else {
      if (this.wiggleTimer > 0) {
        this.wiggleTimer = Math.max(0, this.wiggleTimer - dt);
      }
      this.group.scale.setScalar(this.baseScale);
      if (this.mouthMesh) {
        this.mouthMesh.scale.setScalar(1);
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const mat of this._ownedMaterials) {
      mat.dispose();
    }
    this._ownedMaterials.length = 0;
  }
}
