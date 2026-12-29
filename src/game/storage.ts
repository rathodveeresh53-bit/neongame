import { CHARACTERS, STAGES } from './config';
import type { GameSettings, HighScoreEntry, SaveData } from './types';

const STORAGE_KEY = 'neon_rush_cyber_runner_save_v1';

const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.45,
  sfxVolume: 0.72,
  muted: false,
  quality: 'high',
  cameraShake: true,
  showFps: false,
};

const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestDistance: 0,
  totalCoins: 0,
  totalRuns: 0,
  totalDistance: 0,
  unlockedCharacters: ['vex'],
  selectedCharacter: 'vex',
  highScores: [],
  settings: DEFAULT_SETTINGS,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const unlocked = Array.isArray(parsed.unlockedCharacters)
      ? Array.from(new Set(['vex', ...parsed.unlockedCharacters.filter((id) => CHARACTERS.some((c) => c.id === id))]))
      : ['vex'];

    const selected =
      parsed.selectedCharacter && unlocked.includes(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : 'vex';

    return {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestDistance: typeof parsed.bestDistance === 'number' && Number.isFinite(parsed.bestDistance) ? Math.max(0, Math.floor(parsed.bestDistance)) : 0,
      totalCoins: typeof parsed.totalCoins === 'number' && Number.isFinite(parsed.totalCoins) ? Math.max(0, Math.floor(parsed.totalCoins)) : 0,
      totalRuns: typeof parsed.totalRuns === 'number' && Number.isFinite(parsed.totalRuns) ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      totalDistance: typeof parsed.totalDistance === 'number' && Number.isFinite(parsed.totalDistance) ? Math.max(0, Math.floor(parsed.totalDistance)) : 0,
      unlockedCharacters: unlocked,
      selectedCharacter: selected,
      highScores: Array.isArray(parsed.highScores) ? parsed.highScores.slice(0, 10) : [],
      settings: {
        musicVolume: typeof parsed.settings?.musicVolume === 'number' ? clamp01(parsed.settings.musicVolume) : DEFAULT_SETTINGS.musicVolume,
        sfxVolume: typeof parsed.settings?.sfxVolume === 'number' ? clamp01(parsed.settings.sfxVolume) : DEFAULT_SETTINGS.sfxVolume,
        muted: Boolean(parsed.settings?.muted),
        quality:
          parsed.settings?.quality === 'low' || parsed.settings?.quality === 'medium' || parsed.settings?.quality === 'high'
            ? parsed.settings.quality
            : DEFAULT_SETTINGS.quality,
        cameraShake: typeof parsed.settings?.cameraShake === 'boolean' ? parsed.settings.cameraShake : DEFAULT_SETTINGS.cameraShake,
        showFps: Boolean(parsed.settings?.showFps),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function recordRunResult(
  save: SaveData,
  result: { score: number; distance: number; coins: number; stageIndex: number; characterId: string }
): { updated: SaveData; isNewBest: boolean } {
  const score = Math.max(0, Math.floor(result.score));
  const distance = Math.max(0, Math.floor(result.distance));
  const coins = Math.max(0, Math.floor(result.coins));
  const isNewBest = score > save.bestScore;

  const entry: HighScoreEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    score,
    distance,
    coins,
    stage: result.stageIndex + 1,
    stageName: STAGES[result.stageIndex]?.name ?? 'Neon Streets',
    characterId: result.characterId,
    date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
  };

  const highScores = [...save.highScores, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const updated: SaveData = {
    ...save,
    bestScore: Math.max(save.bestScore, score),
    bestDistance: Math.max(save.bestDistance, distance),
    totalCoins: save.totalCoins + coins,
    totalRuns: save.totalRuns + 1,
    totalDistance: save.totalDistance + distance,
    highScores,
  };

  persistSaveData(updated);
  return { updated, isNewBest };
}

export function unlockCharacter(save: SaveData, characterId: string): SaveData | null {
  const character = CHARACTERS.find((c) => c.id === characterId);
  if (!character) return null;
  if (save.unlockedCharacters.includes(characterId)) return save;
  if (save.totalCoins < character.cost) return null;

  const updated: SaveData = {
    ...save,
    totalCoins: save.totalCoins - character.cost,
    unlockedCharacters: [...save.unlockedCharacters, characterId],
    selectedCharacter: characterId,
  };
  persistSaveData(updated);
  return updated;
}

export function selectCharacter(save: SaveData, characterId: string): SaveData {
  if (!save.unlockedCharacters.includes(characterId)) return save;
  const updated: SaveData = {
    ...save,
    selectedCharacter: characterId,
  };
  persistSaveData(updated);
  return updated;
}

export function updateSettings(save: SaveData, partial: Partial<GameSettings>): SaveData {
  const updated: SaveData = {
    ...save,
    settings: { ...save.settings, ...partial },
  };
  persistSaveData(updated);
  return updated;
}

export function clearHighScores(save: SaveData): SaveData {
  const updated: SaveData = {
    ...save,
    bestScore: 0,
    bestDistance: 0,
    highScores: [],
  };
  persistSaveData(updated);
  return updated;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
