export type GameMode = 'menu' | 'playing' | 'paused' | 'gameover' | 'characters';

export type QualityLevel = 'low' | 'medium' | 'high';

export type PowerUpType = 'magnet' | 'shield' | 'speed' | 'double';

export type ObstacleType =
  | 'roadBarrier'
  | 'movingVehicle'
  | 'laserGate'
  | 'roadBlock'
  | 'electricBarrier'
  | 'construction'
  | 'movingDrone';

export interface StageConfig {
  index: number;
  name: string;
  difficulty: string;
  startDistance: number;
  speedBonus: number;
  spawnInterval: number;
  complexPatternChance: number;
  palette: {
    skyTop: string;
    skyBottom: string;
    fogColor: string;
    fogDensity: number;
    ambientColor: string;
    primaryNeon: string;
    secondaryNeon: string;
    accentNeon: string;
    buildingTint: string;
    roadGlow: string;
    windowPalette: string[];
    sunColor: string;
  };
}

export interface CharacterConfig {
  id: string;
  name: string;
  codename: string;
  cost: number;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  suitColor: string;
  visorColor: string;
  emissiveIntensity: number;
  perk: string;
}

export interface PowerUpConfig {
  type: PowerUpType;
  label: string;
  duration: number;
  color: string;
  icon: string;
  description: string;
}

export interface ActivePowerUp {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface HighScoreEntry {
  id: string;
  score: number;
  distance: number;
  coins: number;
  stage: number;
  stageName: string;
  characterId: string;
  date: string;
}

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  quality: QualityLevel;
  cameraShake: boolean;
  showFps: boolean;
}

export interface SaveData {
  bestScore: number;
  bestDistance: number;
  totalCoins: number;
  totalRuns: number;
  totalDistance: number;
  unlockedCharacters: string[];
  selectedCharacter: string;
  highScores: HighScoreEntry[];
  settings: GameSettings;
}

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  distance: number;
  coins: number;
  totalCoins: number;
  speedKmh: number;
  rawSpeed: number;
  stageIndex: number;
  stageName: string;
  stageDifficulty: string;
  stageBannerTimer: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  activePowerUps: ActivePowerUp[];
  fps: number;
  crashCause: string;
  stageProgress: number;
  nextStageDistance: number | null;
}
