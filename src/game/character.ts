import * as THREE from 'three';
import type { CharacterConfig } from './types';

export type RunnerAnimState = 'run' | 'jump' | 'slide' | 'idle' | 'crash';

export class CyberRunnerCharacter {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly leftShinPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly rightShinPivot = new THREE.Group();

  private readonly shieldBubble: THREE.Mesh;
  private readonly shieldRing: THREE.Mesh;
  private readonly magnetRingA: THREE.Mesh;
  private readonly magnetRingB: THREE.Mesh;
  private readonly jetGlowLeft: THREE.Mesh;
  private readonly jetGlowRight: THREE.Mesh;
  private readonly contactShadow: THREE.Mesh;

  private readonly primaryMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly secondaryMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly suitMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly visorMaterial: THREE.MeshStandardMaterial;

  private animTime = 0;
  private lastStepSign = 1;
  public onFootstep: (() => void) | null = null;

  constructor(config: CharacterConfig) {
    this.root.add(this.bodyPivot);

    const suitMat = new THREE.MeshStandardMaterial({
      color: config.suitColor,
      roughness: 0.42,
      metalness: 0.65,
    });
    const primaryMat = new THREE.MeshStandardMaterial({
      color: config.primaryColor,
      emissive: config.primaryColor,
      emissiveIntensity: config.emissiveIntensity,
      roughness: 0.2,
      metalness: 0.4,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: config.secondaryColor,
      emissive: config.secondaryColor,
      emissiveIntensity: config.emissiveIntensity * 0.85,
      roughness: 0.25,
      metalness: 0.5,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#20263b',
      roughness: 0.28,
      metalness: 0.88,
    });
    this.visorMaterial = new THREE.MeshStandardMaterial({
      color: config.visorColor,
      emissive: config.visorColor,
      emissiveIntensity: 2.3,
      roughness: 0.08,
      metalness: 0.9,
    });

    this.suitMaterials.push(suitMat);
    this.primaryMaterials.push(primaryMat);
    this.secondaryMaterials.push(secondaryMat);

    // Pelvis / Hips
    this.torsoGroup.position.set(0, 1.0, 0);
    this.bodyPivot.add(this.torsoGroup);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.28), suitMat);
    pelvis.position.set(0, 0, 0);
    pelvis.castShadow = true;
    this.torsoGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.055, 0.3), primaryMat);
    belt.position.set(0, 0.08, 0);
    this.torsoGroup.add(belt);

    // Chest / Torso
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.3), suitMat);
    chest.position.set(0, 0.38, 0);
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // Glowing spine/core strips on front & back
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), primaryMat);
    chestCore.position.set(0, 0.44, -0.17);
    chestCore.scale.set(1.1, 1.25, 0.45);
    this.torsoGroup.add(chestCore);

    const frontTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.32), primaryMat);
    frontTrimL.position.set(-0.18, 0.38, 0);
    this.torsoGroup.add(frontTrimL);
    const frontTrimR = frontTrimL.clone();
    frontTrimR.position.x = 0.18;
    this.torsoGroup.add(frontTrimR);

    // Shoulder armor pads
    const shoulderGeo = new THREE.BoxGeometry(0.22, 0.14, 0.32);
    const leftShoulder = new THREE.Mesh(shoulderGeo, metalMat);
    leftShoulder.position.set(-0.34, 0.62, 0);
    leftShoulder.rotation.z = 0.2;
    this.torsoGroup.add(leftShoulder);
    const rightShoulder = leftShoulder.clone();
    rightShoulder.position.x = 0.34;
    rightShoulder.rotation.z = -0.2;
    this.torsoGroup.add(rightShoulder);

    const shoulderNeonL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.28), secondaryMat);
    shoulderNeonL.position.set(-0.35, 0.68, 0);
    shoulderNeonL.rotation.z = 0.2;
    this.torsoGroup.add(shoulderNeonL);
    const shoulderNeonR = shoulderNeonL.clone();
    shoulderNeonR.position.x = 0.35;
    shoulderNeonR.rotation.z = -0.2;
    this.torsoGroup.add(shoulderNeonR);

    // Cyber Backpack / Thruster pack (prominent from behind in 3rd person!)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), metalMat);
    pack.position.set(0, 0.4, 0.21);
    pack.castShadow = true;
    this.torsoGroup.add(pack);

    const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.05), primaryMat);
    packCore.position.set(0, 0.42, 0.3);
    this.torsoGroup.add(packCore);

    const packVentL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), secondaryMat);
    packVentL.position.set(-0.14, 0.22, 0.24);
    this.torsoGroup.add(packVentL);
    const packVentR = packVentL.clone();
    packVentR.position.x = 0.14;
    this.torsoGroup.add(packVentR);

    // Head + Helmet + Visor
    this.headGroup.position.set(0, 0.72, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8), suitMat);
    neck.position.set(0, 0.02, 0);
    this.headGroup.add(neck);

    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.35, 0.36), suitMat);
    helmet.position.set(0, 0.22, 0);
    helmet.castShadow = true;
    this.headGroup.add(helmet);

    const helmetCrown = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.39), primaryMat);
    helmetCrown.position.set(0, 0.39, 0.02);
    this.headGroup.add(helmetCrown);

    // Back fin for sleek silhouette
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.16), secondaryMat);
    fin.position.set(0, 0.28, 0.22);
    fin.rotation.x = 0.45;
    this.headGroup.add(fin);

    // Glowing wrap-around visor (faces -Z, forward)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.11, 0.22), this.visorMaterial);
    visor.position.set(0, 0.24, -0.09);
    this.headGroup.add(visor);

    // Arms
    this.leftArmPivot.position.set(-0.34, 0.56, 0);
    this.torsoGroup.add(this.leftArmPivot);
    const upperArmL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.14), suitMat);
    upperArmL.position.set(0, -0.15, 0);
    upperArmL.castShadow = true;
    this.leftArmPivot.add(upperArmL);
    this.leftForearmPivot.position.set(0, -0.3, 0);
    this.leftArmPivot.add(this.leftForearmPivot);
    const forearmL = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.3, 0.125), metalMat);
    forearmL.position.set(0, -0.14, 0);
    forearmL.castShadow = true;
    this.leftForearmPivot.add(forearmL);
    const wristL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.14), primaryMat);
    wristL.position.set(0, -0.25, 0);
    this.leftForearmPivot.add(wristL);

    this.rightArmPivot.position.set(0.34, 0.56, 0);
    this.torsoGroup.add(this.rightArmPivot);
    const upperArmR = upperArmL.clone();
    this.rightArmPivot.add(upperArmR);
    this.rightForearmPivot.position.set(0, -0.3, 0);
    this.rightArmPivot.add(this.rightForearmPivot);
    const forearmR = forearmL.clone();
    this.rightForearmPivot.add(forearmR);
    const wristR = wristL.clone();
    this.rightForearmPivot.add(wristR);

    // Legs
    this.leftLegPivot.position.set(-0.15, 0.96, 0);
    this.bodyPivot.add(this.leftLegPivot);
    const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.2), suitMat);
    thighL.position.set(0, -0.22, 0);
    thighL.castShadow = true;
    this.leftLegPivot.add(thighL);
    const thighTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.22), secondaryMat);
    thighTrimL.position.set(-0.08, -0.22, 0);
    this.leftLegPivot.add(thighTrimL);

    this.leftShinPivot.position.set(0, -0.44, 0);
    this.leftLegPivot.add(this.leftShinPivot);
    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.18), metalMat);
    shinL.position.set(0, -0.21, 0);
    shinL.castShadow = true;
    this.leftShinPivot.add(shinL);
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), suitMat);
    bootL.position.set(0, -0.45, -0.06);
    bootL.castShadow = true;
    this.leftShinPivot.add(bootL);
    const soleL = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.045, 0.36), primaryMat);
    soleL.position.set(0, -0.51, -0.06);
    this.leftShinPivot.add(soleL);
    this.jetGlowLeft = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.32, 8),
      new THREE.MeshBasicMaterial({ color: config.primaryColor, transparent: true, opacity: 0 })
    );
    this.jetGlowLeft.rotation.x = Math.PI;
    this.jetGlowLeft.position.set(0, -0.68, -0.02);
    this.leftShinPivot.add(this.jetGlowLeft);

    this.rightLegPivot.position.set(0.15, 0.96, 0);
    this.bodyPivot.add(this.rightLegPivot);
    const thighR = thighL.clone();
    this.rightLegPivot.add(thighR);
    const thighTrimR = thighTrimL.clone();
    thighTrimR.position.x = 0.08;
    this.rightLegPivot.add(thighTrimR);

    this.rightShinPivot.position.set(0, -0.44, 0);
    this.rightLegPivot.add(this.rightShinPivot);
    const shinR = shinL.clone();
    this.rightShinPivot.add(shinR);
    const bootR = bootL.clone();
    this.rightShinPivot.add(bootR);
    const soleR = soleL.clone();
    this.rightShinPivot.add(soleR);
    this.jetGlowRight = this.jetGlowLeft.clone();
    this.jetGlowRight.material = (this.jetGlowLeft.material as THREE.MeshBasicMaterial).clone();
    this.rightShinPivot.add(this.jetGlowRight);

    // Shield Aura
    this.shieldBubble = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.38, 1),
      new THREE.MeshBasicMaterial({
        color: '#00ffa6',
        wireframe: true,
        transparent: true,
        opacity: 0.48,
      })
    );
    this.shieldBubble.position.set(0, 1.05, 0);
    this.shieldBubble.visible = false;
    this.root.add(this.shieldBubble);

    this.shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.035, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#00ffa6', transparent: true, opacity: 0.72 })
    );
    this.shieldRing.rotation.x = Math.PI / 2;
    this.shieldRing.position.set(0, 1.05, 0);
    this.shieldRing.visible = false;
    this.root.add(this.shieldRing);

    // Magnet Field Rings
    this.magnetRingA = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.03, 6, 32),
      new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.75 })
    );
    this.magnetRingA.rotation.x = Math.PI / 2;
    this.magnetRingA.visible = false;
    this.root.add(this.magnetRingA);

    this.magnetRingB = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.025, 6, 32),
      new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.5 })
    );
    this.magnetRingB.rotation.x = Math.PI / 2;
    this.magnetRingB.visible = false;
    this.root.add(this.magnetRingB);

    // Crisp dark contact shadow anchored at ground height
    this.contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 20),
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.55 })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);
  }

  public applyTheme(config: CharacterConfig): void {
    this.suitMaterials.forEach((m) => m.color.set(config.suitColor));
    this.primaryMaterials.forEach((m) => {
      m.color.set(config.primaryColor);
      m.emissive.set(config.primaryColor);
      m.emissiveIntensity = config.emissiveIntensity;
    });
    this.secondaryMaterials.forEach((m) => {
      m.color.set(config.secondaryColor);
      m.emissive.set(config.secondaryColor);
      m.emissiveIntensity = config.emissiveIntensity * 0.85;
    });
    this.visorMaterial.color.set(config.visorColor);
    this.visorMaterial.emissive.set(config.visorColor);
    (this.jetGlowLeft.material as THREE.MeshBasicMaterial).color.set(config.primaryColor);
    (this.jetGlowRight.material as THREE.MeshBasicMaterial).color.set(config.primaryColor);
  }

  public update(
    dt: number,
    state: RunnerAnimState,
    speed: number,
    laneTilt: number,
    groundHeight: number,
    hasShield: boolean,
    hasMagnet: boolean,
    hasSpeedBoost: boolean
  ): void {
    this.animTime += dt;
    const cycleRate = Math.max(8, speed * 0.42);

    // Contact shadow stays on road even when jumping
    this.contactShadow.position.y = 0.03 - groundHeight;
    const shadowScale = Math.max(0.42, 1 - groundHeight * 0.14);
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);

    // Jet flare when jumping or speed boosting
    const jetOpacity = state === 'jump' ? 0.72 : hasSpeedBoost ? 0.85 : 0;
    const jetScale = hasSpeedBoost ? 1.5 + Math.sin(this.animTime * 40) * 0.25 : 0.9 + Math.sin(this.animTime * 35) * 0.2;
    (this.jetGlowLeft.material as THREE.MeshBasicMaterial).opacity = jetOpacity;
    (this.jetGlowRight.material as THREE.MeshBasicMaterial).opacity = jetOpacity;
    this.jetGlowLeft.scale.set(1, jetScale, 1);
    this.jetGlowRight.scale.set(1, jetScale, 1);

    // Reset base pivot smoothly
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, laneTilt, Math.min(1, dt * 16));
    this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, laneTilt * 0.55, Math.min(1, dt * 16));

    if (state === 'run') {
      const t = this.animTime * cycleRate;
      const swing = Math.sin(t);
      const stepSign = swing >= 0 ? 1 : -1;
      if (stepSign !== this.lastStepSign && groundHeight <= 0.05) {
        this.lastStepSign = stepSign;
        this.onFootstep?.();
      }

      const bob = Math.abs(Math.cos(t)) * 0.11;
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, bob, Math.min(1, dt * 20));
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, hasSpeedBoost ? 0.34 : 0.18, Math.min(1, dt * 14));
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 1.0, Math.min(1, dt * 18));
      this.torsoGroup.rotation.y = Math.sin(t) * 0.14;
      this.headGroup.rotation.x = -0.14;

      this.leftLegPivot.position.y = THREE.MathUtils.lerp(this.leftLegPivot.position.y, 0.96, Math.min(1, dt * 18));
      this.rightLegPivot.position.y = THREE.MathUtils.lerp(this.rightLegPivot.position.y, 0.96, Math.min(1, dt * 18));
      this.leftLegPivot.rotation.x = swing * 0.92;
      this.rightLegPivot.rotation.x = -swing * 0.92;
      this.leftShinPivot.rotation.x = Math.max(0.08, -Math.cos(t - 0.5) * 0.95);
      this.rightShinPivot.rotation.x = Math.max(0.08, Math.cos(t - 0.5) * 0.95);

      this.leftArmPivot.rotation.x = -swing * 0.85;
      this.rightArmPivot.rotation.x = swing * 0.85;
      this.leftForearmPivot.rotation.x = -0.75;
      this.rightForearmPivot.rotation.x = -0.75;
    } else if (state === 'jump') {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.06, Math.min(1, dt * 12));
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.2, Math.min(1, dt * 10));
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 1.02, Math.min(1, dt * 14));
      this.torsoGroup.rotation.y = 0;
      this.headGroup.rotation.x = -0.16;

      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.65, Math.min(1, dt * 14));
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, -0.38, Math.min(1, dt * 14));
      this.leftShinPivot.rotation.x = THREE.MathUtils.lerp(this.leftShinPivot.rotation.x, 1.05, Math.min(1, dt * 14));
      this.rightShinPivot.rotation.x = THREE.MathUtils.lerp(this.rightShinPivot.rotation.x, 0.65, Math.min(1, dt * 14));

      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -1.15, Math.min(1, dt * 12));
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -0.95, Math.min(1, dt * 12));
      this.leftForearmPivot.rotation.x = -0.4;
      this.rightForearmPivot.rotation.x = -0.4;
    } else if (state === 'slide') {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, -0.42, Math.min(1, dt * 22));
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, -1.08, Math.min(1, dt * 22));
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 0.92, Math.min(1, dt * 18));
      this.torsoGroup.rotation.y = 0.25;
      this.headGroup.rotation.x = 0.65;

      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.15, Math.min(1, dt * 20));
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0.55, Math.min(1, dt * 20));
      this.leftShinPivot.rotation.x = THREE.MathUtils.lerp(this.leftShinPivot.rotation.x, 0.08, Math.min(1, dt * 20));
      this.rightShinPivot.rotation.x = THREE.MathUtils.lerp(this.rightShinPivot.rotation.x, 1.45, Math.min(1, dt * 20));

      this.leftArmPivot.rotation.x = 0.5;
      this.rightArmPivot.rotation.x = -0.5;
      this.leftForearmPivot.rotation.x = -0.5;
      this.rightForearmPivot.rotation.x = -0.5;
    } else if (state === 'crash') {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, -0.25, Math.min(1, dt * 10));
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, -1.35, Math.min(1, dt * 9));
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0.55, Math.min(1, dt * 8));
      this.leftArmPivot.rotation.x = -1.6;
      this.rightArmPivot.rotation.x = -1.2;
      this.leftLegPivot.rotation.x = 0.5;
      this.rightLegPivot.rotation.x = -0.4;
    } else {
      // Heroic idle breathing on menu
      const b = Math.sin(this.animTime * 2.4);
      this.bodyPivot.position.y = b * 0.04;
      this.bodyPivot.rotation.x = 0.04;
      this.torsoGroup.rotation.y = Math.sin(this.animTime * 0.8) * 0.1;
      this.headGroup.rotation.y = Math.sin(this.animTime * 1.1) * 0.12;
      this.headGroup.rotation.x = 0;
      this.leftLegPivot.rotation.x = -0.1;
      this.rightLegPivot.rotation.x = 0.1;
      this.leftShinPivot.rotation.x = 0.14;
      this.rightShinPivot.rotation.x = 0.14;
      this.leftArmPivot.rotation.x = 0.1 + b * 0.05;
      this.rightArmPivot.rotation.x = -0.1 - b * 0.05;
      this.leftForearmPivot.rotation.x = -0.4;
      this.rightForearmPivot.rotation.x = -0.4;
    }

    // Shield visuals
    this.shieldBubble.visible = hasShield;
    this.shieldRing.visible = hasShield;
    if (hasShield) {
      this.shieldBubble.rotation.y += dt * 1.6;
      this.shieldBubble.rotation.x += dt * 0.8;
      this.shieldRing.rotation.z -= dt * 2.4;
      const pulse = 1 + Math.sin(this.animTime * 7) * 0.045;
      this.shieldBubble.scale.setScalar(pulse);
    }

    // Magnet rings
    this.magnetRingA.visible = hasMagnet;
    this.magnetRingB.visible = hasMagnet;
    if (hasMagnet) {
      const p1 = (this.animTime * 1.4) % 1;
      const p2 = (this.animTime * 1.4 + 0.5) % 1;
      this.magnetRingA.position.y = 0.35 + p1 * 1.5;
      this.magnetRingA.scale.setScalar(1.3 - p1 * 0.5);
      (this.magnetRingA.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * 0.78;
      this.magnetRingB.position.y = 0.35 + p2 * 1.5;
      this.magnetRingB.scale.setScalar(1.3 - p2 * 0.5);
      (this.magnetRingB.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.78;
    }
  }
}
