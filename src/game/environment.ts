import * as THREE from 'three';
import { BILLBOARD_TEXTS, ROAD_WIDTH, SEGMENT_COUNT, SEGMENT_LENGTH, STAGES } from './config';
import {
  createBillboardTexture,
  createBuildingWindowTexture,
  createRoadTextures,
  createSkyTexture,
} from './textures';
import type { StageConfig } from './types';

interface CitySegment {
  group: THREE.Group;
  z: number;
  trafficLights: THREE.Mesh[];
  billboards: THREE.Mesh[];
  neonTrimMeshes: THREE.Mesh[];
  archMeshes: THREE.Mesh[];
}

interface AmbientVehicle {
  mesh: THREE.Group;
  speed: number;
  dir: number;
  baseY: number;
  x: number;
}

interface SkyDrone {
  group: THREE.Group;
  orbitX: number;
  orbitY: number;
  speed: number;
  phase: number;
  z: number;
}

export class CyberCityEnvironment {
  public readonly group = new THREE.Group();
  public readonly pursuerDrone = new THREE.Group();

  private readonly segments: CitySegment[] = [];
  private readonly ambientVehicles: AmbientVehicle[] = [];
  private readonly skyDrones: SkyDrone[] = [];

  private readonly roadMaterial: THREE.MeshStandardMaterial;
  private readonly curbGlowPrimary: THREE.MeshStandardMaterial;
  private readonly curbGlowSecondary: THREE.MeshStandardMaterial;
  private readonly buildingMats: THREE.MeshStandardMaterial[] = [];
  private readonly moonMat: THREE.MeshBasicMaterial;
  private readonly moonRingMat: THREE.MeshBasicMaterial;
  private readonly sunMesh: THREE.Mesh;
  private readonly skyDome: THREE.Mesh;
  private readonly starField: THREE.Points;
  private readonly speedLines: THREE.LineSegments;
  private readonly speedLinesMat: THREE.LineBasicMaterial;
  private readonly fog: THREE.FogExp2;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly accentLightL: THREE.PointLight;
  private readonly accentLightR: THREE.PointLight;
  private readonly pursuerEyeMat: THREE.MeshBasicMaterial;

  private currentFogColor = new THREE.Color(STAGES[0].palette.fogColor);
  private currentPrimary = new THREE.Color(STAGES[0].palette.primaryNeon);
  private currentSecondary = new THREE.Color(STAGES[0].palette.secondaryNeon);
  private currentAmbient = new THREE.Color(STAGES[0].palette.ambientColor);
  private currentRoadGlow = new THREE.Color(STAGES[0].palette.roadGlow);
  private currentSun = new THREE.Color(STAGES[0].palette.sunColor);

  private time = 0;

  constructor(scene: THREE.Scene) {
    // Fog & atmospheric depth
    this.fog = new THREE.FogExp2(STAGES[0].palette.fogColor, STAGES[0].palette.fogDensity);
    scene.fog = this.fog;
    scene.background = new THREE.Color(STAGES[0].palette.skyTop);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight('#78a6ff', '#1b0d2e', 1.15);
    scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#d8e8ff', 1.35);
    this.dirLight.position.set(16, 36, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 95;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 32;
    this.dirLight.shadow.camera.bottom = -18;
    scene.add(this.dirLight);

    this.accentLightL = new THREE.PointLight(STAGES[0].palette.primaryNeon, 30, 40, 1.3);
    this.accentLightL.position.set(-9, 6, -4);
    scene.add(this.accentLightL);

    this.accentLightR = new THREE.PointLight(STAGES[0].palette.secondaryNeon, 30, 40, 1.3);
    this.accentLightR.position.set(9, 6, -4);
    scene.add(this.accentLightR);

    // Night Sky Dome
    const skyTex = createSkyTexture();
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(260, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.group.add(this.skyDome);

    // Starfield
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 210 + Math.random() * 25;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r * 0.8 + 18;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#e6f2ff', size: 1.35, fog: false, transparent: true, opacity: 0.85 })
    );
    this.group.add(this.starField);

    // Giant futuristic synth horizon sun/moon
    this.moonMat = new THREE.MeshBasicMaterial({ color: STAGES[0].palette.sunColor, fog: false, transparent: true, opacity: 0.9 });
    this.sunMesh = new THREE.Mesh(new THREE.CircleGeometry(36, 40), this.moonMat);
    this.sunMesh.position.set(0, 34, -225);
    this.group.add(this.sunMesh);

    this.moonRingMat = new THREE.MeshBasicMaterial({ color: STAGES[0].palette.primaryNeon, fog: false, transparent: true, opacity: 0.45 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(43, 45.2, 48), this.moonRingMat);
    ring.position.set(0, 34, -224);
    this.group.add(ring);

    // Shared highway & trim materials
    const roadTex = createRoadTextures();
    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: roadTex.map,
      emissive: new THREE.Color(STAGES[0].palette.roadGlow),
      emissiveMap: roadTex.emissiveMap,
      emissiveIntensity: 1.45,
      roughnessMap: roadTex.roughnessMap,
      roughness: 0.32,
      metalness: 0.72,
    });

    this.curbGlowPrimary = new THREE.MeshStandardMaterial({
      color: STAGES[0].palette.primaryNeon,
      emissive: STAGES[0].palette.primaryNeon,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    this.curbGlowSecondary = new THREE.MeshStandardMaterial({
      color: STAGES[0].palette.secondaryNeon,
      emissive: STAGES[0].palette.secondaryNeon,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });

    // Building materials with varied procedural glowing windows
    for (let i = 0; i < 4; i++) {
      const tex = createBuildingWindowTexture(STAGES[0].palette.windowPalette, i + 1);
      tex.repeat.set(1, 2);
      const mat = new THREE.MeshStandardMaterial({
        color: '#1b2038',
        map: tex,
        emissive: '#ffffff',
        emissiveMap: tex,
        emissiveIntensity: 0.72,
        roughness: 0.38,
        metalness: 0.65,
      });
      this.buildingMats.push(mat);
    }

    // Billboard textures
    const billboardTextures = BILLBOARD_TEXTS.map((b) => createBillboardTexture(b.title, b.sub, b.color));

    // Create recyclable highway & city segments
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const z = -i * SEGMENT_LENGTH + SEGMENT_LENGTH * 0.5;
      const seg = this.buildSegment(z, i, billboardTextures);
      this.segments.push(seg);
      this.group.add(seg.group);
    }

    // Create distant moving hover-traffic along sky-lanes
    this.buildAmbientVehicles();

    // Create orbiting patrol drones overhead
    this.buildSkyDrones();

    // Create speed lines effect around player
    const lineCount = 60;
    const linePositions = new Float32Array(lineCount * 6);
    for (let i = 0; i < lineCount; i++) {
      const side = Math.random() > 0.5 ? 1 : -1;
      const x = side * (5 + Math.random() * 14);
      const y = 0.8 + Math.random() * 9;
      const z = -Math.random() * 90;
      const len = 4 + Math.random() * 7;
      linePositions[i * 6] = x;
      linePositions[i * 6 + 1] = y;
      linePositions[i * 6 + 2] = z;
      linePositions[i * 6 + 3] = x;
      linePositions[i * 6 + 4] = y;
      linePositions[i * 6 + 5] = z + len;
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    this.speedLinesMat = new THREE.LineBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.0 });
    this.speedLines = new THREE.LineSegments(lineGeo, this.speedLinesMat);
    this.group.add(this.speedLines);

    // Automated AI security hunter drone that chases behind the player
    this.pursuerEyeMat = new THREE.MeshBasicMaterial({ color: '#ff1744' });
    this.buildPursuerDrone();
    this.group.add(this.pursuerDrone);

    scene.add(this.group);
  }

  private buildSegment(z: number, index: number, billboardTextures: THREE.CanvasTexture[]): CitySegment {
    const group = new THREE.Group();
    group.position.z = z;

    const trafficLights: THREE.Mesh[] = [];
    const billboards: THREE.Mesh[] = [];
    const neonTrimMeshes: THREE.Mesh[] = [];
    const archMeshes: THREE.Mesh[] = [];

    // Road deck
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH), this.roadMaterial);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    group.add(road);

    // Side aprons / cyber walkways
    const apronMat = new THREE.MeshStandardMaterial({ color: '#0d1020', roughness: 0.55, metalness: 0.6 });
    const apronL = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, SEGMENT_LENGTH), apronMat);
    apronL.position.set(-ROAD_WIDTH / 2 - 14, -0.22, 0);
    group.add(apronL);
    const apronR = apronL.clone();
    apronR.position.x = ROAD_WIDTH / 2 + 14;
    group.add(apronR);

    // Glowing highway side guardrails
    const railGeo = new THREE.BoxGeometry(0.45, 0.72, SEGMENT_LENGTH);
    const railMat = new THREE.MeshStandardMaterial({ color: '#1a2238', roughness: 0.35, metalness: 0.85 });
    const railL = new THREE.Mesh(railGeo, railMat);
    railL.position.set(-ROAD_WIDTH / 2 - 0.35, 0.36, 0);
    group.add(railL);
    const railR = railL.clone();
    railR.position.x = ROAD_WIDTH / 2 + 0.35;
    group.add(railR);

    const railStripGeo = new THREE.BoxGeometry(0.14, 0.14, SEGMENT_LENGTH);
    const stripL = new THREE.Mesh(railStripGeo, this.curbGlowPrimary);
    stripL.position.set(-ROAD_WIDTH / 2 - 0.14, 0.68, 0);
    group.add(stripL);
    neonTrimMeshes.push(stripL);

    const stripR = new THREE.Mesh(railStripGeo, this.curbGlowSecondary);
    stripR.position.set(ROAD_WIDTH / 2 + 0.14, 0.68, 0);
    group.add(stripR);
    neonTrimMeshes.push(stripR);

    // Futuristic arch gantry + traffic lights on every segment
    const archMat = new THREE.MeshStandardMaterial({ color: '#151b2d', roughness: 0.35, metalness: 0.88 });
    const pillarGeo = new THREE.BoxGeometry(0.65, 11.5, 0.8);
    const archPillarL = new THREE.Mesh(pillarGeo, archMat);
    archPillarL.position.set(-ROAD_WIDTH / 2 - 0.9, 5.75, 0);
    group.add(archPillarL);
    const archPillarR = archPillarL.clone();
    archPillarR.position.x = ROAD_WIDTH / 2 + 0.9;
    group.add(archPillarR);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.4, 0.72, 0.85), archMat);
    beam.position.set(0, 11.2, 0);
    group.add(beam);

    const archGlow = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 1.2, 0.16, 0.95),
      index % 2 === 0 ? this.curbGlowPrimary : this.curbGlowSecondary
    );
    archGlow.position.set(0, 10.78, 0);
    group.add(archGlow);
    archMeshes.push(archGlow);

    // Animated traffic lights hanging from the arch
    if (index % 2 === 0) {
      for (const lx of [-3.2, 0, 3.2]) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 0.4), archMat);
        housing.position.set(lx, 10.1, 0.52);
        group.add(housing);
        const lamp = new THREE.Mesh(
          new THREE.CircleGeometry(0.18, 12),
          new THREE.MeshBasicMaterial({ color: lx === 0 ? '#00f0ff' : '#ff2bd6' })
        );
        lamp.position.set(lx, 10.1, 0.74);
        group.add(lamp);
        trafficLights.push(lamp);
      }
    }

    // Tall Cyberpunk Skyscrapers on both sides
    const buildSide = (side: number) => {
      let cursor = -SEGMENT_LENGTH / 2 + 5;
      let bIdx = 0;
      while (cursor < SEGMENT_LENGTH / 2 - 2) {
        const w = 7 + Math.random() * 6;
        const d = 9 + Math.random() * 8;
        const h = 24 + Math.random() * 52;
        const mat = this.buildingMats[(index + bIdx + (side > 0 ? 1 : 0)) % this.buildingMats.length];
        const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        const x = side * (ROAD_WIDTH / 2 + 7.5 + Math.random() * 5 + w / 2);
        bMesh.position.set(x, h / 2 - 0.5, cursor);
        group.add(bMesh);

        // Glowing roofline trim
        const trimMat = Math.random() > 0.5 ? this.curbGlowPrimary : this.curbGlowSecondary;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.45, d + 0.25), trimMat);
        roof.position.set(x, h - 0.4, cursor);
        group.add(roof);

        // Occasional vertical neon blade sign
        if (Math.random() > 0.42) {
          const signH = 7 + Math.random() * 10;
          const sign = new THREE.Mesh(new THREE.BoxGeometry(0.28, signH, 1.5), trimMat);
          sign.position.set(x - side * (w / 2 + 0.4), 10 + Math.random() * 14, cursor);
          group.add(sign);
        }

        // Far-back taller background tower for deep skyline
        if (bIdx === 1) {
          const bh = 48 + Math.random() * 58;
          const bgMat = this.buildingMats[(index + 2) % this.buildingMats.length];
          const backTower = new THREE.Mesh(new THREE.BoxGeometry(14, bh, 14), bgMat);
          backTower.position.set(side * (ROAD_WIDTH / 2 + 32 + Math.random() * 14), bh / 2 - 0.5, cursor);
          group.add(backTower);
          // Rooftop aviation beacon
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff1744' }));
          beacon.position.set(backTower.position.x, bh + 0.4, cursor);
          group.add(beacon);
        }

        cursor += d + 2.5 + Math.random() * 2;
        bIdx++;
      }
    };

    buildSide(-1);
    buildSide(1);

    // Holographic Billboards overhanging road sides
    const bbCount = index % 2 === 0 ? 2 : 1;
    for (let i = 0; i < bbCount; i++) {
      const side = i === 0 ? (index % 2 === 0 ? -1 : 1) : 1;
      const tex = billboardTextures[(index * 2 + i) % billboardTextures.length];
      const bbMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
      const bb = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.1), bbMat);
      bb.position.set(side * (ROAD_WIDTH / 2 + 4.4), 7.8 + (i % 2) * 3.8, (i - 0.5) * 14);
      bb.rotation.y = side * -0.42;
      group.add(bb);
      billboards.push(bb);
    }

    return { group, z, trafficLights, billboards, neonTrimMeshes, archMeshes };
  }

  private buildAmbientVehicles(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#111626', metalness: 0.9, roughness: 0.2 });
    const glowColors = ['#00f0ff', '#ff2bd6', '#ffbe0b', '#00ffa6'];
    for (let i = 0; i < 16; i++) {
      const car = new THREE.Group();
      const color = glowColors[i % glowColors.length];
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 3.6), bodyMat);
      car.add(hull);
      const streak = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.14, 0.35),
        new THREE.MeshBasicMaterial({ color })
      );
      streak.position.set(0, 0, i % 2 === 0 ? 1.9 : -1.9);
      car.add(streak);
      const trail = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.08, 4.5),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.26 })
      );
      trail.position.set(0, 0, i % 2 === 0 ? -3.4 : 3.4);
      car.add(trail);

      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (ROAD_WIDTH / 2 + 4 + (i % 4) * 3.8);
      const baseY = 12 + (i % 5) * 5.2;
      const z = -Math.random() * 240;
      const dir = i % 3 === 0 ? 1 : -1;
      const speed = 22 + Math.random() * 34;

      car.position.set(x, baseY, z);
      this.group.add(car);
      this.ambientVehicles.push({ mesh: car, speed, dir, baseY, x });
    }
  }

  private buildSkyDrones(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#1b2030', roughness: 0.3, metalness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), bodyMat);
      hull.scale.set(1.4, 0.6, 1.4);
      g.add(hull);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff1744' }));
      eye.position.set(0, -0.1, 0.72);
      g.add(eye);
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 11, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.set(0, -5.6, 0);
      g.add(beam);

      const z = -30 - i * 38;
      g.position.set(0, 15 + (i % 3) * 3.5, z);
      this.group.add(g);
      this.skyDrones.push({
        group: g,
        orbitX: 4 + (i % 3) * 3.2,
        orbitY: 14 + (i % 3) * 3.4,
        speed: 0.7 + Math.random() * 0.6,
        phase: i * 1.1,
        z,
      });
    }
  }

  private buildPursuerDrone(): void {
    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 1),
      new THREE.MeshStandardMaterial({ color: '#161722', roughness: 0.22, metalness: 0.9 })
    );
    body.scale.set(1.5, 0.62, 1.3);
    this.pursuerDrone.add(body);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.06, 8, 24),
      this.pursuerEyeMat
    );
    halo.rotation.x = Math.PI / 2;
    this.pursuerDrone.add(halo);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), this.pursuerEyeMat);
    eye.position.set(0, 0, -0.78);
    this.pursuerDrone.add(eye);

    const wingGeo = new THREE.BoxGeometry(0.9, 0.1, 0.45);
    const wingMat = new THREE.MeshStandardMaterial({ color: '#242636', metalness: 0.9, roughness: 0.25 });
    const wL = new THREE.Mesh(wingGeo, wingMat);
    wL.position.set(-1.15, 0.1, 0);
    wL.rotation.z = -0.25;
    this.pursuerDrone.add(wL);
    const wR = wL.clone();
    wR.position.x = 1.15;
    wR.rotation.z = 0.25;
    this.pursuerDrone.add(wR);

    this.pursuerDrone.position.set(0, 3.2, 6.5);
  }

  public update(
    dt: number,
    scrollSpeed: number,
    stage: StageConfig,
    speedBoostActive: boolean,
    playerX: number,
    isGameOver: boolean,
    scene: THREE.Scene
  ): void {
    this.time += dt;

    // Recycle city segments infinitely
    const maxBehind = SEGMENT_LENGTH * 1.1;
    let farthestZ = Infinity;
    for (const seg of this.segments) {
      seg.z += scrollSpeed * dt;
      if (seg.z < farthestZ) farthestZ = seg.z;
    }
    for (const seg of this.segments) {
      if (seg.z > maxBehind) {
        seg.z = farthestZ - SEGMENT_LENGTH;
        farthestZ = seg.z;
      }
      seg.group.position.z = seg.z;

      // Subtle holographic flicker & animated traffic lights
      const phase = Math.floor(this.time * 1.5 + seg.z * 0.05) % 3;
      seg.trafficLights.forEach((lamp, i) => {
        const mat = lamp.material as THREE.MeshBasicMaterial;
        mat.color.set(i === phase ? '#00ffa6' : i === (phase + 1) % 3 ? '#ffbe0b' : '#ff1744');
      });
    }

    // Move distant sky traffic
    for (const v of this.ambientVehicles) {
      v.mesh.position.z += (scrollSpeed * 0.45 + v.speed * v.dir) * dt;
      if (v.mesh.position.z > 40) {
        v.mesh.position.z = -230 - Math.random() * 40;
      } else if (v.mesh.position.z < -270) {
        v.mesh.position.z = 35;
      }
    }

    // Orbit patrol drones overhead
    for (const d of this.skyDrones) {
      const a = this.time * d.speed + d.phase;
      d.group.position.x = Math.sin(a) * d.orbitX;
      d.group.position.y = d.orbitY + Math.cos(a * 1.5) * 0.9;
      d.group.position.z += scrollSpeed * 0.25 * dt;
      if (d.group.position.z > 24) {
        d.group.position.z = -220;
      }
      d.group.rotation.y = Math.cos(a) * 0.35;
    }

    // Speed streaks intensity
    const streakAlpha = speedBoostActive ? 0.62 : Math.max(0, (scrollSpeed - 32) / 55) * 0.38;
    this.speedLinesMat.opacity = THREE.MathUtils.lerp(this.speedLinesMat.opacity, streakAlpha, dt * 6);
    this.speedLinesMat.color.set(speedBoostActive ? '#ffbe0b' : stage.palette.primaryNeon);
    const posAttr = this.speedLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 6) {
      const dz = (scrollSpeed * (speedBoostActive ? 2.4 : 1.7)) * dt;
      arr[i + 2] += dz;
      arr[i + 5] += dz;
      if (arr[i + 2] > 18) {
        const len = arr[i + 5] - arr[i + 2];
        arr[i + 2] = -95 - Math.random() * 25;
        arr[i + 5] = arr[i + 2] + len;
      }
    }
    posAttr.needsUpdate = true;

    // Pursuer AI hunter drone tracks player from behind
    const targetZ = isGameOver ? 1.8 : speedBoostActive ? 11 : 6.2 + Math.sin(this.time * 1.4) * 0.7;
    const targetY = isGameOver ? 2.4 : 3.4 + Math.sin(this.time * 2.5) * 0.35;
    this.pursuerDrone.position.x = THREE.MathUtils.lerp(this.pursuerDrone.position.x, playerX * 0.85, Math.min(1, dt * 4.5));
    this.pursuerDrone.position.y = THREE.MathUtils.lerp(this.pursuerDrone.position.y, targetY, Math.min(1, dt * 5));
    this.pursuerDrone.position.z = THREE.MathUtils.lerp(this.pursuerDrone.position.z, targetZ, Math.min(1, dt * 4));
    this.pursuerDrone.rotation.z = (playerX - this.pursuerDrone.position.x) * -0.18;

    // Smoothly transition atmosphere & lighting to current stage palette
    const lerpRate = Math.min(1, dt * 1.25);
    this.currentFogColor.lerp(new THREE.Color(stage.palette.fogColor), lerpRate);
    this.currentPrimary.lerp(new THREE.Color(stage.palette.primaryNeon), lerpRate);
    this.currentSecondary.lerp(new THREE.Color(stage.palette.secondaryNeon), lerpRate);
    this.currentAmbient.lerp(new THREE.Color(stage.palette.ambientColor), lerpRate);
    this.currentRoadGlow.lerp(new THREE.Color(stage.palette.roadGlow), lerpRate);
    this.currentSun.lerp(new THREE.Color(stage.palette.sunColor), lerpRate);

    this.fog.color.copy(this.currentFogColor);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, stage.palette.fogDensity, lerpRate);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(new THREE.Color(stage.palette.skyTop), lerpRate);
    }
    this.hemiLight.color.copy(this.currentAmbient);
    this.accentLightL.color.copy(this.currentPrimary);
    this.accentLightR.color.copy(this.currentSecondary);
    this.roadMaterial.emissive.copy(this.currentRoadGlow);
    this.curbGlowPrimary.color.copy(this.currentPrimary);
    this.curbGlowPrimary.emissive.copy(this.currentPrimary);
    this.curbGlowSecondary.color.copy(this.currentSecondary);
    this.curbGlowSecondary.emissive.copy(this.currentSecondary);
    this.moonMat.color.copy(this.currentSun);
    this.moonRingMat.color.copy(this.currentPrimary);

    // Subtle pulse on sun/moon
    const pulse = 1 + Math.sin(this.time * 1.2) * 0.02;
    this.sunMesh.scale.setScalar(pulse);
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.dirLight.castShadow = enabled;
  }

  public dispose(): void {
    this.roadMaterial.map?.dispose();
    this.roadMaterial.emissiveMap?.dispose();
    this.roadMaterial.roughnessMap?.dispose();
    this.roadMaterial.dispose();
    this.curbGlowPrimary.dispose();
    this.curbGlowSecondary.dispose();
    this.buildingMats.forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
    this.moonMat.dispose();
    this.moonRingMat.dispose();
    this.speedLinesMat.dispose();
    this.pursuerEyeMat.dispose();
    this.starField.geometry.dispose();
    this.speedLines.geometry.dispose();
    (this.skyDome.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.skyDome.material as THREE.MeshBasicMaterial).dispose();
  }
}
