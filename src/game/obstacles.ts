import * as THREE from 'three';
import { createHazardStripeTexture } from './textures';
import type { ObstacleType } from './types';

export interface ObstacleInstance {
  type: ObstacleType;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  width: number;
  minY: number;
  maxY: number;
  depth: number;
  speedOffset: number;
  swayPhase: number;
  swayAmp: number;
  baseX: number;
  hitLabel: string;
}

export class ObstacleFactory {
  private readonly hazardTex: THREE.CanvasTexture;
  private readonly darkMetalMat: THREE.MeshStandardMaterial;
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly hazardMat: THREE.MeshStandardMaterial;
  private readonly redGlowMat: THREE.MeshStandardMaterial;
  private readonly cyanGlowMat: THREE.MeshStandardMaterial;
  private readonly amberGlowMat: THREE.MeshStandardMaterial;
  private readonly carBodyMat: THREE.MeshStandardMaterial;
  private readonly carBodyAltMat: THREE.MeshStandardMaterial;
  private readonly laserBeamMat: THREE.MeshBasicMaterial;
  private readonly electricBeamMat: THREE.MeshBasicMaterial;

  constructor() {
    this.hazardTex = createHazardStripeTexture('#ffaa00', '#181822');
    this.darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1b2032', roughness: 0.35, metalness: 0.85 });
    this.concreteMat = new THREE.MeshStandardMaterial({ color: '#2b3042', roughness: 0.75, metalness: 0.2 });
    this.hazardMat = new THREE.MeshStandardMaterial({ map: this.hazardTex, roughness: 0.45, metalness: 0.3 });
    this.redGlowMat = new THREE.MeshStandardMaterial({ color: '#ff2352', emissive: '#ff1744', emissiveIntensity: 2.3 });
    this.cyanGlowMat = new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00e5ff', emissiveIntensity: 2.0 });
    this.amberGlowMat = new THREE.MeshStandardMaterial({ color: '#ffbe0b', emissive: '#ff9100', emissiveIntensity: 2.1 });
    this.carBodyMat = new THREE.MeshStandardMaterial({ color: '#141a2e', roughness: 0.18, metalness: 0.9 });
    this.carBodyAltMat = new THREE.MeshStandardMaterial({ color: '#2b132b', roughness: 0.18, metalness: 0.9 });
    this.laserBeamMat = new THREE.MeshBasicMaterial({ color: '#ff1e4d', transparent: true, opacity: 0.9 });
    this.electricBeamMat = new THREE.MeshBasicMaterial({ color: '#00f6ff', transparent: true, opacity: 0.92 });
  }

  public create(type: ObstacleType): ObstacleInstance {
    const group = new THREE.Group();
    let width = 2.4;
    let minY = 0;
    let maxY = 1.1;
    let depth = 1.1;
    let speedOffset = 0;
    let swayAmp = 0;
    let hitLabel = 'OBSTACLE';

    switch (type) {
      case 'roadBarrier': {
        // Low jumpable hazard barrier
        const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.55), this.darkMetalMat);
        baseL.position.set(-1.02, 0.46, 0);
        baseL.castShadow = true;
        group.add(baseL);
        const baseR = baseL.clone();
        baseR.position.x = 1.02;
        group.add(baseR);

        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.48, 0.34), this.hazardMat);
        bar.position.set(0, 0.72, 0);
        bar.castShadow = true;
        group.add(bar);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.38), this.amberGlowMat);
        strip.position.set(0, 1.0, 0);
        group.add(strip);

        width = 2.3;
        minY = 0;
        maxY = 1.06;
        depth = 0.7;
        hitLabel = 'ROAD BARRIER';
        break;
      }

      case 'movingVehicle': {
        // Futuristic hover-car driving toward the player
        const bodyMat = Math.random() > 0.5 ? this.carBodyMat : this.carBodyAltMat;
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 4.4), bodyMat);
        chassis.position.set(0, 0.72, 0);
        chassis.castShadow = true;
        group.add(chassis);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 2.2), this.darkMetalMat);
        cabin.position.set(0, 1.28, -0.2);
        cabin.castShadow = true;
        group.add(cabin);

        // Windshield
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(1.62, 0.4, 2.28),
          new THREE.MeshStandardMaterial({ color: '#0b1c36', emissive: '#00aaff', emissiveIntensity: 0.45, roughness: 0.05, metalness: 0.9 })
        );
        glass.position.set(0, 1.28, -0.2);
        group.add(glass);

        // Headlights facing player (+Z)
        const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.12), this.redGlowMat);
        hlL.position.set(-0.68, 0.76, 2.22);
        group.add(hlL);
        const hlR = hlL.clone();
        hlR.position.x = 0.68;
        group.add(hlR);

        // Neon undercarriage strip
        const under = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 4.0), this.cyanGlowMat);
        under.position.set(0, 0.32, 0);
        group.add(under);

        // Roof lightbar
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.25), this.redGlowMat);
        bar.position.set(0, 1.62, -0.2);
        group.add(bar);

        width = 2.2;
        minY = 0;
        maxY = 1.75;
        depth = 4.2;
        speedOffset = 15; // Moves toward the player!
        hitLabel = 'CYBER VEHICLE';
        break;
      }

      case 'laserGate': {
        // Slideable high laser gate! Clear gap underneath y < 1.15
        const pillarGeo = new THREE.BoxGeometry(0.28, 3.2, 0.34);
        const pL = new THREE.Mesh(pillarGeo, this.darkMetalMat);
        pL.position.set(-1.35, 1.6, 0);
        pL.castShadow = true;
        group.add(pL);
        const pR = pL.clone();
        pR.position.x = 1.35;
        group.add(pR);

        const topHeader = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.45, 0.45), this.darkMetalMat);
        topHeader.position.set(0, 3.05, 0);
        group.add(topHeader);

        const topNeon = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.48), this.redGlowMat);
        topNeon.position.set(0, 2.86, 0);
        group.add(topNeon);

        // Twin horizontal red laser beams at head/chest height (slide under!)
        for (const y of [1.45, 1.9, 2.35]) {
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.6, 8), this.laserBeamMat);
          beam.rotation.z = Math.PI / 2;
          beam.position.set(0, y, 0);
          group.add(beam);
        }

        // Slide chevron indicator strip on pillars
        const indL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.38), this.amberGlowMat);
        indL.position.set(-1.35, 0.72, 0);
        group.add(indL);
        const indR = indL.clone();
        indR.position.x = 1.35;
        group.add(indR);

        width = 2.4;
        minY = 1.18; // Safe when sliding (height 0.85)!
        maxY = 3.2;
        depth = 0.65;
        hitLabel = 'LASER GATE';
        break;
      }

      case 'roadBlock': {
        // Tall concrete & steel armored wall (dodge lane)
        const wall = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.55, 1.1), this.concreteMat);
        wall.position.set(0, 1.275, 0);
        wall.castShadow = true;
        group.add(wall);

        const plate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 1.16), this.hazardMat);
        plate.position.set(0, 1.4, 0);
        group.add(plate);

        const neonTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 1.2), this.redGlowMat);
        neonTop.position.set(0, 2.5, 0);
        group.add(neonTop);

        const beaconL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), this.redGlowMat);
        beaconL.position.set(-0.9, 2.75, 0);
        group.add(beaconL);
        const beaconR = beaconL.clone();
        beaconR.position.x = 0.9;
        group.add(beaconR);

        width = 2.45;
        minY = 0;
        maxY = 2.7;
        depth = 1.2;
        hitLabel = 'SECURITY ROADBLOCK';
        break;
      }

      case 'electricBarrier': {
        // Jumpable crackling high-voltage barrier
        const postGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.22, 8);
        const pL = new THREE.Mesh(postGeo, this.darkMetalMat);
        pL.position.set(-1.12, 0.61, 0);
        group.add(pL);
        const pR = pL.clone();
        pR.position.x = 1.12;
        group.add(pR);

        const capL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.cyanGlowMat);
        capL.position.set(-1.12, 1.26, 0);
        group.add(capL);
        const capR = capL.clone();
        capR.position.x = 1.12;
        group.add(capR);

        const arcA = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.11, 0.11), this.electricBeamMat);
        arcA.position.set(0, 0.45, 0);
        group.add(arcA);
        const arcB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.13, 0.13), this.electricBeamMat);
        arcB.position.set(0, 0.92, 0);
        group.add(arcB);

        // Zigzag energy core
        const arcC = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.08), this.amberGlowMat);
        arcC.position.set(0, 0.68, 0);
        arcC.rotation.z = 0.12;
        group.add(arcC);

        width = 2.3;
        minY = 0;
        maxY = 1.24;
        depth = 0.6;
        hitLabel = 'ELECTRIC BARRIER';
        break;
      }

      case 'construction': {
        // Industrial holo-cone scaffold frame (dodge lane)
        const legGeo = new THREE.BoxGeometry(0.22, 2.8, 0.22);
        const fl = new THREE.Mesh(legGeo, this.hazardMat);
        fl.position.set(-1.1, 1.4, 0.45);
        group.add(fl);
        const fr = fl.clone();
        fr.position.x = 1.1;
        group.add(fr);
        const bl = fl.clone();
        bl.position.z = -0.45;
        group.add(bl);
        const br = fr.clone();
        br.position.z = -0.45;
        group.add(br);

        const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.36, 1.1), this.hazardMat);
        crossBar.position.set(0, 1.2, 0);
        crossBar.castShadow = true;
        group.add(crossBar);

        const crossBar2 = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.32, 1.1), this.darkMetalMat);
        crossBar2.position.set(0, 2.45, 0);
        group.add(crossBar2);

        const lampL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 8), this.amberGlowMat);
        lampL.position.set(-1.05, 2.75, 0);
        group.add(lampL);
        const lampR = lampL.clone();
        lampR.position.x = 1.05;
        group.add(lampR);

        // Side cones
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 8), this.amberGlowMat);
        cone.position.set(0, 0.36, 0.6);
        group.add(cone);

        width = 2.4;
        minY = 0;
        maxY = 2.7;
        depth = 1.25;
        hitLabel = 'CONSTRUCTION RIG';
        break;
      }

      case 'movingDrone': {
        // Hovering security drone patrolling at head height (slide under or dodge!)
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), this.darkMetalMat);
        body.scale.set(1.35, 0.7, 1.1);
        body.position.set(0, 1.85, 0);
        body.castShadow = true;
        group.add(body);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.08, 8, 20), this.redGlowMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 1.85, 0);
        group.add(ring);

        // Glowing eye facing player
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), this.redGlowMat);
        eye.position.set(0, 1.85, 0.52);
        group.add(eye);

        // Subtle downward scanner cone
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.85, 1.75, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: '#ff1744', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        cone.position.set(0, 0.95, 0);
        group.add(cone);

        // Side thruster fins
        const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.3), this.darkMetalMat);
        wingL.position.set(-0.9, 1.9, 0);
        group.add(wingL);
        const wingR = wingL.clone();
        wingR.position.x = 0.9;
        group.add(wingR);

        width = 2.0;
        minY = 1.25; // Slide under cleanly!
        maxY = 2.45;
        depth = 1.3;
        speedOffset = 5;
        swayAmp = 0.35;
        hitLabel = 'SECURITY DRONE';
        break;
      }
    }

    group.visible = false;
    return {
      type,
      mesh: group,
      active: false,
      lane: 1,
      width,
      minY,
      maxY,
      depth,
      speedOffset,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp,
      baseX: 0,
      hitLabel,
    };
  }

  public dispose(): void {
    this.hazardTex.dispose();
    this.darkMetalMat.dispose();
    this.concreteMat.dispose();
    this.hazardMat.dispose();
    this.redGlowMat.dispose();
    this.cyanGlowMat.dispose();
    this.amberGlowMat.dispose();
    this.carBodyMat.dispose();
    this.carBodyAltMat.dispose();
    this.laserBeamMat.dispose();
    this.electricBeamMat.dispose();
  }
}
