import React, { useEffect, useRef, useState } from 'react';
import { CharacterSelect } from './components/CharacterSelect';
import { CreditsModal } from './components/CreditsModal';
import { GameHUD } from './components/GameHUD';
import { GameOverScreen } from './components/GameOverScreen';
import { HighScoresModal } from './components/HighScoresModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { SettingsModal } from './components/SettingsModal';
import { CHARACTERS, STAGES } from './game/config';
import { NeonRushEngine } from './game/engine';
import {
  clearHighScores,
  loadSaveData,
  recordRunResult,
  selectCharacter,
  unlockCharacter,
  updateSettings,
} from './game/storage';
import type { GameSettings, HudSnapshot, SaveData } from './game/types';

type ActiveModal = 'none' | 'howto' | 'settings' | 'scores' | 'credits';

const INITIAL_HUD: HudSnapshot = {
  mode: 'menu',
  score: 0,
  bestScore: 0,
  isNewBest: false,
  distance: 0,
  coins: 0,
  totalCoins: 0,
  speedKmh: 100,
  rawSpeed: 24,
  stageIndex: 0,
  stageName: STAGES[0].name,
  stageDifficulty: STAGES[0].difficulty,
  stageBannerTimer: 0,
  comboCount: 0,
  comboMultiplier: 1,
  comboTimerRatio: 0,
  activePowerUps: [],
  fps: 60,
  crashCause: '',
  stageProgress: 0,
  nextStageDistance: STAGES[1].startDistance,
};

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NeonRushEngine | null>(null);
  const saveRef = useRef<SaveData>(loadSaveData());

  const [save, setSave] = useState<SaveData>(saveRef.current);
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    bestScore: saveRef.current.bestScore,
    totalCoins: saveRef.current.totalCoins,
  });
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const initialSave = saveRef.current;
    const engine = new NeonRushEngine(
      host,
      initialSave.settings,
      initialSave.selectedCharacter,
      initialSave.bestScore,
      initialSave.totalCoins,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onRunFinished: (result) => {
          const { updated, isNewBest } = recordRunResult(saveRef.current, result);
          saveRef.current = updated;
          setSave(updated);
          engine.syncSaveSummary(updated.bestScore, updated.totalCoins);
          return { isNewBest };
        },
      }
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    const updated = updateSettings(saveRef.current, partial);
    saveRef.current = updated;
    setSave(updated);
    engineRef.current?.applySettings(updated.settings);
  };

  const handleToggleMute = () => {
    engineRef.current?.audio.unlock();
    const nextMuted = !saveRef.current.settings.muted;
    handleUpdateSettings({ muted: nextMuted });
    if (!nextMuted) engineRef.current?.audio.playButton(false);
  };

  const handlePlay = () => {
    setActiveModal('none');
    engineRef.current?.startGame();
  };

  const handleOpenCharacters = () => {
    engineRef.current?.audio.playButton(false);
    setActiveModal('none');
    engineRef.current?.setMenuView('characters');
  };

  const handleBackToMenu = () => {
    setActiveModal('none');
    engineRef.current?.returnToMenu();
  };

  const handleSelectCharacter = (id: string) => {
    const updated = selectCharacter(saveRef.current, id);
    saveRef.current = updated;
    setSave(updated);
    engineRef.current?.setCharacter(id);
    engineRef.current?.audio.playButton(true);
  };

  const handleUnlockCharacter = (id: string) => {
    const updated = unlockCharacter(saveRef.current, id);
    if (!updated) return;
    saveRef.current = updated;
    setSave(updated);
    engineRef.current?.setCharacter(id);
    engineRef.current?.syncSaveSummary(updated.bestScore, updated.totalCoins);
    engineRef.current?.audio.playPowerUp();
  };

  const handleClearScores = () => {
    engineRef.current?.audio.playButton(false);
    const updated = clearHighScores(saveRef.current);
    saveRef.current = updated;
    setSave(updated);
    engineRef.current?.syncSaveSummary(0, updated.totalCoins);
  };

  const openModal = (modal: ActiveModal) => {
    engineRef.current?.audio.playButton(false);
    setActiveModal(modal);
  };

  const selectedChar = CHARACTERS.find((c) => c.id === save.selectedCharacter) ?? CHARACTERS[0];

  return (
    <div className="app-root">
      <div ref={hostRef} className="game-canvas-host" />
      <div className="screen-vignette" />
      <div className="scanline-overlay" />

      {hud.mode === 'menu' && activeModal === 'none' && (
        <MainMenu
          bestScore={save.bestScore}
          totalCoins={save.totalCoins}
          muted={save.settings.muted}
          selectedCharacterName={selectedChar.name}
          onPlay={handlePlay}
          onOpenCharacters={handleOpenCharacters}
          onOpenHowToPlay={() => openModal('howto')}
          onOpenSettings={() => openModal('settings')}
          onOpenHighScores={() => openModal('scores')}
          onOpenCredits={() => openModal('credits')}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.mode === 'characters' && (
        <CharacterSelect
          totalCoins={save.totalCoins}
          unlockedIds={save.unlockedCharacters}
          selectedId={save.selectedCharacter}
          onSelect={handleSelectCharacter}
          onUnlock={handleUnlockCharacter}
          onBack={handleBackToMenu}
          onPlay={handlePlay}
        />
      )}

      {hud.mode === 'playing' && (
        <GameHUD
          hud={hud}
          showFps={save.settings.showFps}
          onPause={() => engineRef.current?.pauseGame()}
        />
      )}

      {hud.mode === 'paused' && (
        <PauseMenu
          settings={save.settings}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handlePlay}
          onMainMenu={handleBackToMenu}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {hud.mode === 'gameover' && (
        <GameOverScreen
          hud={hud}
          onPlayAgain={handlePlay}
          onMainMenu={handleBackToMenu}
        />
      )}

      {activeModal === 'howto' && <HowToPlayModal onClose={() => setActiveModal('none')} />}
      {activeModal === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'scores' && (
        <HighScoresModal
          save={save}
          onClear={handleClearScores}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'credits' && <CreditsModal onClose={() => setActiveModal('none')} />}
    </div>
  );
};
