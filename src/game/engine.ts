import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CyberAudioEngine } from './audio';
import { CyberRunnerCharacter } from './character';
import { CHARACTERS, LANE_X, PHYSICS, POWER_UPS, POWER_UP_LIST, STAGES } from './config';
import { CyberCityEnvironment } from './environment';
import { ObstacleFactory, type ObstacleInstance } from './obstacles';
import type {
  ActivePowerUp,
  CharacterConfig,
  GameMode,
  GameSettings,
  HudSnapshot,
  ObstacleType,
  PowerUpType,
  QualityLevel,
} from './types';

interface CoinInstance {
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  baseY: number;
  phase: number;
  magnetized: boolean;
}

interface PowerUpPickup {
  mesh: THREE.Group;
  type: PowerUpType;
  active: boolean;
  baseY: number;
  phase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  active: boolean;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

const OBSTACLE_TYPES: ObstacleType[] = [
  'roadBarrier',
  'movingVehicle',
  'laserGate',
  'roadBlock',
  'electricBarrier',
  'construction',
  'movingDrone',
];

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinished: (result: { score: number; distance: number; coins: number; stageIndex: number; characterId: string }) => { isNewBest: boolean };
}

export class NeonRushEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  public readonly audio = new CyberAudioEngine();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  private readonly environment: CyberCityEnvironment;
  private readonly obstacleFactory = new ObstacleFactory();
  private readonly runner: CyberRunnerCharacter;

  private readonly obstaclePool: ObstacleInstance[] = [];
  private readonly coinPool: CoinInstance[] = [];
  private readonly powerUpPool: PowerUpPickup[] = [];
  private readonly particlePool: Particle[] = [];

  private rafId: number | null = null;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;

  // Game State
  private mode: GameMode = 'menu';
  private settings: GameSettings;
  private selectedCharacter: CharacterConfig = CHARACTERS[0];
  private bestScore = 0;
  private totalCoinsBank = 0;
  private isNewBest = false;

  // Runner Kinematics
  private targetLane = 1;
  private playerX = 0;
  private playerY = 0;
  private velocityY = 0;
  private isGrounded = true;
  private isSliding = false;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private slideBufferTimer = 0;
  private laneTilt = 0;
  private invulnTimer = 0;

  // Run Metrics
  private score = 0;
  private distance = 0;
  private coinsCollected = 0;
  private speed = PHYSICS.baseSpeed;
  private stageIndex = 0;
  private stageBannerTimer = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private comboMultiplier = 1;
  private crashCause = '';
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private gameOverCameraTime = 0;
  private menuTime = 0;

  // Spawning
  private spawnTimer = 0.8;
  private wavesSincePowerUp = 0;
  private activePowerUps = new Map<PowerUpType, number>();

  // Touch input state
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  // Bound listeners
  private readonly handleResizeBound: () => void;
  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;
  private readonly handleTouchStartBound: (e: TouchEvent) => void;
  private readonly handleTouchMoveBound: (e: TouchEvent) => void;
  private readonly handleTouchEndBound: (e: TouchEvent) => void;
  private readonly handleVisibilityBound: () => void;

  // Reusable math vectors
  private readonly tempVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    selectedCharacterId: string,
    bestScore: number,
    totalCoinsBank: number,
    callbacks: GameEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = { ...settings };
    this.bestScore = bestScore;
    this.totalCoinsBank = totalCoinsBank;
    this.selectedCharacter = CHARACTERS.find((c) => c.id === selectedCharacterId) ?? CHARACTERS[0];

    this.audio.applySettings(this.settings);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = settings.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & Camera
    this.scene = new THREE.Scene();
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, 340);
    this.camera.position.set(0, 5.2, 10.5);

    // Post-processing bloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight),
      0.42,
      0.55,
      0.72
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Environment & Runner
    this.environment = new CyberCityEnvironment(this.scene);
    this.environment.pursuerDrone.visible = false;
    this.runner = new CyberRunnerCharacter(this.selectedCharacter);
    this.runner.onFootstep = () => {
      if (this.mode === 'playing' && this.isGrounded && !this.isSliding) {
        this.audio.playFootstep();
      }
    };
    this.scene.add(this.runner.root);

    // Pre-allocate object pools (zero runtime GC pressure!)
    this.initPools();
    this.applyQuality(this.settings.quality);

    // Event listeners
    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleTouchStartBound = this.handleTouchStart.bind(this);
    this.handleTouchMoveBound = this.handleTouchMove.bind(this);
    this.handleTouchEndBound = this.handleTouchEnd.bind(this);
    this.handleVisibilityBound = this.handleVisibility.bind(this);

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    container.addEventListener('touchstart', this.handleTouchStartBound, { passive: false });
    container.addEventListener('touchmove', this.handleTouchMoveBound, { passive: false });
    container.addEventListener('touchend', this.handleTouchEndBound, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityBound);

    this.lastTime = performance.now();
    this.emitHud();
    this.loop(this.lastTime);
  }

  private initPools(): void {
    // Obstacles pool (3 instances per type = 21 reusable obstacles)
    for (const type of OBSTACLE_TYPES) {
      const count = type === 'roadBarrier' || type === 'laserGate' || type === 'movingVehicle' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const obs = this.obstacleFactory.create(type);
        this.scene.add(obs.mesh);
        this.obstaclePool.push(obs);
      }
    }

    // Coin pool (42 glowing hex energy coins)
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 6);
    const coinMat = new THREE.MeshStandardMaterial({
      color: '#ffd54f',
      emissive: '#ffaa00',
      emissiveIntensity: 1.85,
      roughness: 0.15,
      metalness: 0.85,
    });
    const innerGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.17, 6);
    const innerMat = new THREE.MeshBasicMaterial({ color: '#00f6ff' });

    for (let i = 0; i < 42; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(coinGeo, coinMat);
      outer.rotation.x = Math.PI / 2;
      g.add(outer);
      const inner = new THREE.Mesh(innerGeo, innerMat);
      inner.rotation.x = Math.PI / 2;
      g.add(inner);
      g.visible = false;
      this.scene.add(g);
      this.coinPool.push({
        mesh: g,
        active: false,
        lane: 1,
        baseY: 1.0,
        phase: Math.random() * Math.PI * 2,
        magnetized: false,
      });
    }

    // Power-up pool (2 per type = 8)
    for (const cfg of POWER_UP_LIST) {
      for (let i = 0; i < 2; i++) {
        const g = new THREE.Group();
        const coreMat = new THREE.MeshStandardMaterial({
          color: cfg.color,
          emissive: cfg.color,
          emissiveIntensity: 2.2,
          roughness: 0.12,
          metalness: 0.6,
        });
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), coreMat);
        g.add(core);
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.76, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.8 })
        );
        g.add(halo);
        g.visible = false;
        this.scene.add(g);
        this.powerUpPool.push({
          mesh: g,
          type: cfg.type,
          active: false,
          baseY: 1.25,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Particle burst pool (90 particles)
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        active: false,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        gravity: -16,
      });
    }
  }

  public applySettings(settings: GameSettings): void {
    const prevQuality = this.settings.quality;
    this.settings = { ...settings };
    this.audio.applySettings(settings);
    if (prevQuality !== settings.quality) {
      this.applyQuality(settings.quality);
    }
    this.emitHud();
  }

  private applyQuality(quality: QualityLevel): void {
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
      this.environment.setShadowsEnabled(false);
      this.bloomPass.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.4));
      this.renderer.shadowMap.enabled = false;
      this.environment.setShadowsEnabled(false);
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.32;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 1.85));
      this.renderer.shadowMap.enabled = true;
      this.environment.setShadowsEnabled(true);
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.44;
    }
    this.handleResize();
  }

  public setCharacter(characterId: string): void {
    const found = CHARACTERS.find((c) => c.id === characterId);
    if (!found) return;
    this.selectedCharacter = found;
    this.runner.applyTheme(found);
    this.spawnBurst(this.runner.root.position.x, 1.1, 0, found.primaryColor, 18, 8);
  }

  public syncSaveSummary(bestScore: number, totalCoinsBank: number): void {
    this.bestScore = bestScore;
    this.totalCoinsBank = totalCoinsBank;
    this.emitHud();
  }

  public setMenuView(mode: 'menu' | 'characters'): void {
    this.mode = mode;
    this.environment.pursuerDrone.visible = false;
    if (mode === 'menu' || mode === 'characters') {
      this.audio.stopMusic();
      this.clearEntities();
      this.targetLane = 1;
      this.playerX = 0;
      this.playerY = 0;
      this.runner.root.position.set(0, 0, 0);
      this.runner.root.rotation.set(0, mode === 'characters' ? Math.PI : 0, 0);
    }
    this.emitHud();
  }

  public startGame(): void {
    this.audio.unlock();
    this.audio.playButton(true);
    this.clearEntities();
    this.environment.pursuerDrone.visible = true;

    this.mode = 'playing';
    this.score = 0;
    this.distance = 0;
    this.coinsCollected = 0;
    this.isNewBest = false;
    this.stageIndex = 0;
    this.stageBannerTimer = 2.6;
    this.speed = PHYSICS.baseSpeed;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboMultiplier = 1;
    this.crashCause = '';
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.gameOverCameraTime = 0;

    this.targetLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velocityY = 0;
    this.isGrounded = true;
    this.isSliding = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideBufferTimer = 0;
    this.laneTilt = 0;
    this.invulnTimer = 0;

    this.runner.root.position.set(0, 0, 0);
    this.runner.root.rotation.set(0, 0, 0);

    this.activePowerUps.clear();
    this.spawnTimer = 0.7;
    this.wavesSincePowerUp = 0;

    // Seed inviting opening coin line right ahead
    this.spawnCoinLine(1, -22, 5, 1.0, 3.2);

    this.audio.setStage(0);
    this.audio.startMusic();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.audio.pauseMusic();
    this.audio.playButton(false);
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.lastTime = performance.now();
    this.audio.playButton(true);
    this.audio.startMusic();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.audio.playButton(false);
    this.setMenuView('menu');
  }

  private clearEntities(): void {
    for (const o of this.obstaclePool) {
      o.active = false;
      o.mesh.visible = false;
    }
    for (const c of this.coinPool) {
      c.active = false;
      c.mesh.visible = false;
      c.magnetized = false;
    }
    for (const p of this.powerUpPool) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const pt of this.particlePool) {
      pt.active = false;
      pt.mesh.visible = false;
    }
  }

  // Player controls (shared by keyboard & touch)
  public moveLeft(): void {
    if (this.mode !== 'playing') return;
    if (this.targetLane > 0) {
      this.targetLane -= 1;
      this.laneTilt = 0.42;
      this.audio.playLaneSwitch();
    }
  }

  public moveRight(): void {
    if (this.mode !== 'playing') return;
    if (this.targetLane < 2) {
      this.targetLane += 1;
      this.laneTilt = -0.42;
      this.audio.playLaneSwitch();
    }
  }

  public triggerJump(): void {
    if (this.mode !== 'playing') return;
    this.jumpBufferTimer = 0.16;
  }

  public triggerSlide(): void {
    if (this.mode !== 'playing') return;
    if (!this.isGrounded) {
      // Fast-fall straight into a snappy slide!
      this.velocityY = Math.min(this.velocityY, PHYSICS.fastFallForce);
      this.slideBufferTimer = 0.25;
      return;
    }
    this.executeSlide();
  }

  private executeJump(): void {
    this.velocityY = PHYSICS.jumpForce;
    this.isGrounded = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.audio.playJump();
    this.spawnBurst(this.playerX, 0.15, 0, this.selectedCharacter.primaryColor, 8, 5);
  }

  private executeSlide(): void {
    this.isSliding = true;
    this.slideTimer = PHYSICS.slideDuration;
    this.slideBufferTimer = 0;
    this.audio.playSlide();
    this.spawnBurst(this.playerX, 0.15, 0.3, this.selectedCharacter.secondaryColor, 6, 4);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
      if (this.mode === 'playing' || this.mode === 'paused') {
        e.preventDefault();
      }
    }

    if (e.repeat) return;

    const key = e.key.toLowerCase();
    if (key === 'escape' || key === 'p') {
      if (this.mode === 'playing') this.pauseGame();
      else if (this.mode === 'paused') this.resumeGame();
      return;
    }

    if (this.mode !== 'playing') return;

    if (key === 'arrowleft' || key === 'a') this.moveLeft();
    else if (key === 'arrowright' || key === 'd') this.moveRight();
    else if (key === 'arrowup' || key === 'w' || key === ' ') this.triggerJump();
    else if (key === 'arrowdown' || key === 's') this.triggerSlide();
  }

  private handleTouchStart(e: TouchEvent): void {
    if (this.mode !== 'playing' || e.touches.length === 0) return;
    this.touchActive = true;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  }

  private handleTouchMove(e: TouchEvent): void {
    if (this.mode !== 'playing') return;
    e.preventDefault();
    if (!this.touchActive || e.touches.length === 0) return;

    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 28;

    if (Math.abs(dx) >= threshold || Math.abs(dy) >= threshold) {
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) this.moveRight();
        else this.moveLeft();
      } else {
        if (dy < 0) this.triggerJump();
        else this.triggerSlide();
      }
      this.touchActive = false;
    }
  }

  private handleTouchEnd(): void {
    this.touchActive = false;
  }

  private handleVisibility(): void {
    if (document.hidden && this.mode === 'playing') {
      this.pauseGame();
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  private loop(now: number): void {
    this.rafId = window.requestAnimationFrame((t) => this.loop(t));

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // FPS counter
    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (this.mode === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else {
        this.updatePlaying(rawDt);
      }
    } else if (this.mode === 'menu' || this.mode === 'characters') {
      this.updateShowcase(rawDt);
    } else if (this.mode === 'gameover') {
      this.updateGameOver(rawDt);
    }

    this.updateParticles(rawDt);
    this.renderFrame();

    if (this.mode === 'playing') {
      this.hudEmitAccum += rawDt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }
  }

  private updateShowcase(dt: number): void {
    this.menuTime += dt;
    const stage = STAGES[0];
    this.environment.update(dt, 14, stage, false, 0, false, this.scene);

    if (this.mode === 'characters') {
      this.runner.root.position.set(0, 0.42, 0);
      this.runner.root.rotation.y += dt * 0.65;
      this.runner.update(dt, 'idle', 0, 0, 0, false, false, false);

      this.camera.position.lerp(this.tempVec.set(0, 1.85, 3.85), Math.min(1, dt * 6));
      this.camera.lookAt(0, 1.32, 0);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 44, Math.min(1, dt * 5));
      this.camera.updateProjectionMatrix();
    } else {
      this.runner.root.rotation.y = 0;
      this.runner.root.position.set(0, 0, 0);
      this.runner.update(dt, 'run', 22, Math.sin(this.menuTime * 0.9) * 0.08, 0, false, false, false);

      const camX = Math.sin(this.menuTime * 0.35) * 1.65;
      const camY = 3.15 + Math.cos(this.menuTime * 0.45) * 0.32;
      this.camera.position.lerp(this.tempVec.set(camX, camY, 7.2), Math.min(1, dt * 3));
      this.camera.lookAt(0, 1.85, -14);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 58, Math.min(1, dt * 4));
      this.camera.updateProjectionMatrix();
    }
  }

  private updatePlaying(dt: number): void {
    const stage = STAGES[this.stageIndex];
    const hasSpeed = this.activePowerUps.has('speed');
    const hasShield = this.activePowerUps.has('shield');
    const hasMagnet = this.activePowerUps.has('magnet');

    // Update power-up timers
    for (const [type, remaining] of Array.from(this.activePowerUps.entries())) {
      const next = remaining - dt;
      if (next <= 0) {
        this.activePowerUps.delete(type);
      } else {
        this.activePowerUps.set(type, next);
      }
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboMultiplier = 1;
      }
    }

    // Speed progression
    const baseTargetSpeed = Math.min(
      PHYSICS.maxSpeed,
      PHYSICS.baseSpeed + stage.speedBonus + this.distance * PHYSICS.speedRampPerMeter
    );
    const targetSpeed = hasSpeed ? baseTargetSpeed * PHYSICS.speedBoostMultiplier : baseTargetSpeed;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, dt * 4));

    // Distance & Score
    const deltaDist = this.speed * dt;
    this.distance += deltaDist;
    const perkMult = this.selectedCharacter.id === 'solar' ? 1.15 : 1.0;
    this.score += deltaDist * (1.2 + this.stageIndex * 0.35) * perkMult * (hasSpeed ? 1.4 : 1);

    // Check stage milestones
    let newStage = 0;
    for (let i = STAGES.length - 1; i >= 0; i--) {
      if (this.distance >= STAGES[i].startDistance) {
        newStage = i;
        break;
      }
    }
    if (newStage !== this.stageIndex) {
      this.stageIndex = newStage;
      this.stageBannerTimer = 2.8;
      this.score += 500 * (newStage + 1); // Stage survival bonus!
      this.audio.setStage(newStage);
      this.audio.playStageUp();
      this.spawnBurst(this.playerX, 1.8, -1, STAGES[newStage].palette.primaryNeon, 24, 12);
    }
    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    // Input buffering
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.isGrounded) {
        this.executeJump();
      }
    }
    if (this.slideBufferTimer > 0) {
      this.slideBufferTimer -= dt;
      if (this.isGrounded) {
        this.executeSlide();
      }
    }

    // Horizontal smooth lane switching
    const targetX = LANE_X[this.targetLane];
    this.playerX = THREE.MathUtils.lerp(this.playerX, targetX, Math.min(1, dt * PHYSICS.laneSwitchSpeed));
    this.laneTilt = THREE.MathUtils.lerp(this.laneTilt, (targetX - this.playerX) * -0.14, Math.min(1, dt * 12));

    // Vertical jump physics
    if (!this.isGrounded) {
      this.velocityY -= PHYSICS.gravity * dt;
      this.playerY += this.velocityY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velocityY = 0;
        this.isGrounded = true;
        this.spawnBurst(this.playerX, 0.08, 0, this.selectedCharacter.accentColor, 5, 3);
      }
    }

    // Slide timer
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (Math.random() < 0.45) {
        this.spawnBurst(this.playerX, 0.1, 0.4, this.selectedCharacter.primaryColor, 1, 2.5);
      }
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    // Update character transform & animation
    this.runner.root.position.set(this.playerX, this.playerY, 0);
    const animState = !this.isGrounded ? 'jump' : this.isSliding ? 'slide' : 'run';
    this.runner.update(dt, animState, this.speed, this.laneTilt, this.playerY, hasShield, hasMagnet, hasSpeed);

    // Update city environment
    this.environment.update(dt, this.speed, stage, hasSpeed, this.playerX, false, this.scene);

    // Spawner
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnWave(stage);
      const speedFactor = PHYSICS.baseSpeed / Math.max(PHYSICS.baseSpeed, this.speed);
      this.spawnTimer = Math.max(0.54, stage.spawnInterval * (0.78 + speedFactor * 0.25) * (0.9 + Math.random() * 0.22));
    }

    // Update & collide obstacles
    const playerBottom = this.playerY;
    const playerTop = this.playerY + (this.isSliding ? PHYSICS.playerSlideHeight : PHYSICS.playerStandHeight);
    const playerHalfW = PHYSICS.playerWidth * 0.44;
    const playerHalfD = 0.36;

    for (const obs of this.obstaclePool) {
      if (!obs.active) continue;
      obs.mesh.position.z += (this.speed + obs.speedOffset) * dt;

      if (obs.swayAmp > 0) {
        obs.swayPhase += dt * 3.2;
        obs.mesh.position.x = obs.baseX + Math.sin(obs.swayPhase) * obs.swayAmp;
      }

      if (obs.mesh.position.z > 14) {
        obs.active = false;
        obs.mesh.visible = false;
        continue;
      }

      // Check AABB collision with slight fairness inset
      const dx = Math.abs(this.playerX - obs.mesh.position.x);
      const dz = Math.abs(obs.mesh.position.z);
      const overlapX = dx < playerHalfW + obs.width * 0.41;
      const overlapZ = dz < playerHalfD + obs.depth * 0.43;
      const overlapY = playerBottom < obs.maxY - 0.1 && playerTop > obs.minY + 0.12;

      if (overlapX && overlapZ && overlapY) {
        if (hasSpeed) {
          // Overdrive smashes straight through obstacles for bonus points!
          obs.active = false;
          obs.mesh.visible = false;
          this.score += 120;
          this.shakeIntensity = 0.35;
          this.audio.playSmash();
          this.spawnBurst(obs.mesh.position.x, 1.2, obs.mesh.position.z, '#ffbe0b', 18, 12);
        } else if (this.invulnTimer > 0) {
          continue;
        } else if (hasShield) {
          // Shield absorbs one hit!
          this.activePowerUps.delete('shield');
          this.invulnTimer = 1.1;
          this.hitstopTimer = 0.05;
          this.shakeIntensity = 0.52;
          obs.active = false;
          obs.mesh.visible = false;
          this.audio.playShieldBreak();
          this.spawnBurst(this.playerX, 1.1, 0, '#00ffa6', 24, 14);
        } else {
          this.triggerGameOver(obs.hitLabel);
          return;
        }
      }
    }

    // Update & collect coins
    const magnetRadius = PHYSICS.coinMagnetRadius * (this.selectedCharacter.id === 'nova' ? 1.15 : 1.0);
    const hasDouble = this.activePowerUps.has('double');

    for (const coin of this.coinPool) {
      if (!coin.active) continue;
      coin.phase += dt * 4.5;
      coin.mesh.rotation.y += dt * 3.8;
      coin.mesh.position.z += this.speed * dt;

      if (coin.mesh.position.z > 10) {
        coin.active = false;
        coin.mesh.visible = false;
        coin.magnetized = false;
        continue;
      }

      const cx = coin.mesh.position.x;
      const cy = coin.mesh.position.y;
      const cz = coin.mesh.position.z;
      const distSq = (cx - this.playerX) ** 2 + (cy - (this.playerY + 1.0)) ** 2 + cz ** 2;

      if (hasMagnet && distSq < magnetRadius * magnetRadius) {
        coin.magnetized = true;
      }

      if (coin.magnetized) {
        coin.mesh.position.x = THREE.MathUtils.lerp(cx, this.playerX, Math.min(1, dt * 16));
        coin.mesh.position.y = THREE.MathUtils.lerp(cy, this.playerY + 1.05, Math.min(1, dt * 16));
        coin.mesh.position.z = THREE.MathUtils.lerp(cz, 0, Math.min(1, dt * 14));
      } else {
        coin.mesh.position.y = coin.baseY + Math.sin(coin.phase) * 0.16;
      }

      const collectDistSq =
        (coin.mesh.position.x - this.playerX) ** 2 +
        (coin.mesh.position.y - (this.playerY + 0.95)) ** 2 +
        coin.mesh.position.z ** 2;

      if (collectDistSq < PHYSICS.coinCollectRadius * PHYSICS.coinCollectRadius) {
        coin.active = false;
        coin.mesh.visible = false;
        coin.magnetized = false;

        this.comboCount += 1;
        this.comboTimer = PHYSICS.comboDecaySeconds;
        this.comboMultiplier = Math.min(PHYSICS.maxComboMultiplier, 1 + Math.floor(this.comboCount / 6));

        const gain = hasDouble ? 2 : 1;
        this.coinsCollected += gain;
        this.score += 25 * gain * this.comboMultiplier * perkMult;

        this.audio.playCoin(this.comboCount);
        this.spawnBurst(coin.mesh.position.x, coin.mesh.position.y, coin.mesh.position.z, '#ffd54f', 6, 5.5);
      }
    }

    // Update & collect power-ups
    for (const p of this.powerUpPool) {
      if (!p.active) continue;
      p.phase += dt * 3.5;
      p.mesh.rotation.y += dt * 2.8;
      p.mesh.children[1].rotation.x += dt * 3.2;
      p.mesh.position.z += this.speed * dt;
      p.mesh.position.y = p.baseY + Math.sin(p.phase) * 0.22;

      if (p.mesh.position.z > 10) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const dx = Math.abs(p.mesh.position.x - this.playerX);
      const dz = Math.abs(p.mesh.position.z);
      const dy = Math.abs(p.mesh.position.y - (this.playerY + 1.1));
      if (dx < 1.35 && dz < 1.35 && dy < 1.45) {
        p.active = false;
        p.mesh.visible = false;

        const cfg = POWER_UPS[p.type];
        const durationBonus = this.selectedCharacter.id === 'apex' ? 1.2 : 1.0;
        this.activePowerUps.set(p.type, cfg.duration * durationBonus);
        this.score += 150;
        this.audio.playPowerUp();
        this.spawnBurst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, cfg.color, 20, 10);
      }
    }

    // Smooth camera follow + FOV speed sensation + screen shake
    const targetFov = hasSpeed ? 78 : 62 + Math.min(10, (this.speed - PHYSICS.baseSpeed) * 0.24);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.9);
      if (this.settings.cameraShake) {
        shakeX = (Math.random() - 0.5) * this.shakeIntensity;
        shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      }
    }

    const camX = THREE.MathUtils.lerp(this.camera.position.x, this.playerX * 0.62, Math.min(1, dt * 7.5)) + shakeX;
    const camY = THREE.MathUtils.lerp(this.camera.position.y, 4.7 + this.playerY * 0.42, Math.min(1, dt * 6.5)) + shakeY;
    this.camera.position.set(camX, camY, 8.6);
    this.camera.lookAt(this.playerX * 0.45, 1.55 + this.playerY * 0.35, -14);
  }

  private updateGameOver(dt: number): void {
    this.gameOverCameraTime += dt;
    this.environment.update(dt, 0, STAGES[this.stageIndex], false, this.playerX, true, this.scene);
    this.runner.update(dt, 'crash', 0, 0, 0, false, false, false);

    // Dramatic orbiting camera around downed runner
    const angle = this.gameOverCameraTime * 0.35;
    const cx = this.playerX + Math.sin(angle) * 5.8;
    const cz = Math.cos(angle) * 5.8 + 1.5;
    this.camera.position.lerp(this.tempVec.set(cx, 3.6, cz), Math.min(1, dt * 3));
    this.camera.lookAt(this.playerX, 0.9, 0);
  }

  private spawnWave(stage: typeof STAGES[number]): void {
    const spawnZ = -126;
    const lanes = [0, 1, 2];

    // Pick random safe lane first so EVERY wave is 100% passable!
    const safeLane = lanes[Math.floor(Math.random() * lanes.length)];
    const otherLanes = lanes.filter((l) => l !== safeLane);

    const roll = Math.random();
    const isComplex = roll < stage.complexPatternChance;

    if (!isComplex) {
      // Single or double obstacle wave leaving safe lane completely open
      const obsLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
      const type = this.pickObstacleType(stage.index);
      this.activateObstacle(type, obsLane, spawnZ);

      if (Math.random() < 0.42 + stage.index * 0.08) {
        const secondLane = otherLanes.find((l) => l !== obsLane)!;
        const type2 = this.pickObstacleType(stage.index, type === 'movingVehicle' ? ['movingVehicle'] : []);
        this.activateObstacle(type2, secondLane, spawnZ - (Math.random() < 0.5 ? 0 : 7));
      }

      // Coins along the safe lane
      this.spawnCoinLine(safeLane, spawnZ - 6, 4 + Math.floor(Math.random() * 2), 1.0, 3.3);
    } else {
      // Dynamic challenge wave: safe lane gets a jump/slide skill obstacle while sides are blocked!
      const skillType: ObstacleType =
        Math.random() < 0.48
          ? Math.random() < 0.5
            ? 'roadBarrier'
            : 'electricBarrier'
          : Math.random() < 0.55
            ? 'laserGate'
            : 'movingDrone';

      this.activateObstacle(skillType, safeLane, spawnZ);

      // Block the other two lanes with varied obstacles
      const tA = this.pickObstacleType(stage.index, ['movingDrone']);
      const tB = this.pickObstacleType(stage.index, ['movingVehicle']);
      this.activateObstacle(tA, otherLanes[0], spawnZ + (Math.random() * 4 - 2));
      this.activateObstacle(tB, otherLanes[1], spawnZ - (Math.random() * 6));

      // Guide player with reward coins in arc (jump) or low line (slide)!
      if (skillType === 'roadBarrier' || skillType === 'electricBarrier') {
        this.spawnCoinArc(safeLane, spawnZ, 5);
      } else {
        this.spawnCoinLine(safeLane, spawnZ - 4, 4, 0.55, 2.8);
      }
    }

    // Periodically spawn a power-up!
    this.wavesSincePowerUp += 1;
    if (this.wavesSincePowerUp >= 6 + Math.floor(Math.random() * 4)) {
      this.wavesSincePowerUp = 0;
      const pLane = Math.random() < 0.7 ? safeLane : lanes[Math.floor(Math.random() * lanes.length)];
      this.spawnPowerUp(pLane, spawnZ - 14);
    }
  }

  private pickObstacleType(stageIndex: number, exclude: ObstacleType[] = []): ObstacleType {
    const unlocked: ObstacleType[] = ['roadBarrier', 'roadBlock', 'laserGate'];
    if (stageIndex >= 0) unlocked.push('movingVehicle', 'electricBarrier');
    if (stageIndex >= 1) unlocked.push('construction');
    if (stageIndex >= 1) unlocked.push('movingDrone');
    const pool = unlocked.filter((t) => !exclude.includes(t));
    return pool[Math.floor(Math.random() * pool.length)] ?? 'roadBarrier';
  }

  private activateObstacle(type: ObstacleType, lane: number, z: number): void {
    const inst = this.obstaclePool.find((o) => !o.active && o.type === type);
    if (!inst) return;
    inst.active = true;
    inst.lane = lane;
    inst.baseX = LANE_X[lane];
    inst.mesh.position.set(LANE_X[lane], 0, z);
    inst.mesh.visible = true;
  }

  private spawnCoinLine(lane: number, startZ: number, count: number, y: number, spacing: number): void {
    for (let i = 0; i < count; i++) {
      const c = this.coinPool.find((item) => !item.active);
      if (!c) return;
      c.active = true;
      c.magnetized = false;
      c.lane = lane;
      c.baseY = y;
      c.mesh.position.set(LANE_X[lane], y, startZ - i * spacing);
      c.mesh.visible = true;
    }
  }

  private spawnCoinArc(lane: number, centerZ: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const c = this.coinPool.find((item) => !item.active);
      if (!c) return;
      const t = i / Math.max(1, count - 1) - 0.5;
      const arcY = 1.0 + (1 - t * t * 4) * 2.1;
      c.active = true;
      c.magnetized = false;
      c.lane = lane;
      c.baseY = arcY;
      c.mesh.position.set(LANE_X[lane], arcY, centerZ + t * 9.5);
      c.mesh.visible = true;
    }
  }

  private spawnPowerUp(lane: number, z: number): void {
    const inactive = this.powerUpPool.filter((p) => !p.active);
    if (inactive.length === 0) return;
    const pick = inactive[Math.floor(Math.random() * inactive.length)];
    pick.active = true;
    pick.baseY = 1.3;
    pick.mesh.position.set(LANE_X[lane], pick.baseY, z);
    pick.mesh.visible = true;
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count: number, power: number): void {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.mesh.position.set(x, y, z);
      p.vel.set(
        (Math.random() - 0.5) * power * 1.4,
        Math.random() * power + 2,
        (Math.random() - 0.5) * power * 1.2
      );
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = 1;
      p.mesh.scale.setScalar(0.6 + Math.random() * 0.9);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particlePool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const ratio = p.life / p.maxLife;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      p.mesh.scale.setScalar(ratio * 0.95);
    }
  }

  private triggerGameOver(cause: string): void {
    this.mode = 'gameover';
    this.crashCause = cause;
    this.shakeIntensity = 0.95;
    this.gameOverCameraTime = 0;

    this.audio.stopMusic();
    this.audio.playCollision();
    window.setTimeout(() => this.audio.playGameOver(), 220);

    this.spawnBurst(this.playerX, 1.15, 0, '#ff1744', 32, 14);
    this.spawnBurst(this.playerX, 1.15, 0, this.selectedCharacter.primaryColor, 18, 11);

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    const { isNewBest } = this.callbacks.onRunFinished({
      score: finalScore,
      distance: finalDist,
      coins: this.coinsCollected,
      stageIndex: this.stageIndex,
      characterId: this.selectedCharacter.id,
    });
    this.isNewBest = isNewBest;
    if (isNewBest) this.bestScore = finalScore;
    this.emitHud();
  }

  private renderFrame(): void {
    if (this.bloomPass.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitHud(): void {
    const stage = STAGES[this.stageIndex];
    const nextStage = STAGES[this.stageIndex + 1];
    const stageSpan = nextStage ? nextStage.startDistance - stage.startDistance : 1;
    const stageProgress = nextStage
      ? Math.min(1, Math.max(0, (this.distance - stage.startDistance) / stageSpan))
      : 1;

    const activeList: ActivePowerUp[] = Array.from(this.activePowerUps.entries()).map(([type, remaining]) => {
      const dur = POWER_UPS[type].duration * (this.selectedCharacter.id === 'apex' ? 1.2 : 1.0);
      return { type, remaining, duration: dur };
    });

    this.callbacks.onHudUpdate({
      mode: this.mode,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      isNewBest: this.isNewBest,
      distance: Math.floor(this.distance),
      coins: this.coinsCollected,
      totalCoins: this.totalCoinsBank,
      speedKmh: Math.round(this.speed * 4.2),
      rawSpeed: this.speed,
      stageIndex: this.stageIndex,
      stageName: stage.name,
      stageDifficulty: stage.difficulty,
      stageBannerTimer: this.stageBannerTimer,
      comboCount: this.comboCount,
      comboMultiplier: this.comboMultiplier,
      comboTimerRatio: Math.max(0, this.comboTimer / PHYSICS.comboDecaySeconds),
      activePowerUps: activeList,
      fps: this.currentFps,
      crashCause: this.crashCause,
      stageProgress,
      nextStageDistance: nextStage ? nextStage.startDistance : null,
    });
  }

  public dispose(): void {
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.container.removeEventListener('touchstart', this.handleTouchStartBound);
    this.container.removeEventListener('touchmove', this.handleTouchMoveBound);
    this.container.removeEventListener('touchend', this.handleTouchEndBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityBound);

    this.audio.dispose();
    this.environment.dispose();
    this.obstacleFactory.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
