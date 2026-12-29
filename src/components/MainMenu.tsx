import React from 'react';

interface MainMenuProps {
  bestScore: number;
  totalCoins: number;
  muted: boolean;
  selectedCharacterName: string;
  onPlay: () => void;
  onOpenCharacters: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onOpenHighScores: () => void;
  onOpenCredits: () => void;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  bestScore,
  totalCoins,
  muted,
  selectedCharacterName,
  onPlay,
  onOpenCharacters,
  onOpenHowToPlay,
  onOpenSettings,
  onOpenHighScores,
  onOpenCredits,
  onToggleMute,
}) => {
  return (
    <div className="menu-overlay">
      <div className="menu-topbar">
        <div className="stat-chip-group">
          <div className="stat-chip">
            <span>BEST</span>
            <strong>{bestScore.toLocaleString()}</strong>
          </div>
          <div className="stat-chip coins">
            <span>🪙</span>
            <strong>{totalCoins.toLocaleString()}</strong>
          </div>
        </div>

        <button
          type="button"
          className={`icon-btn ${muted ? 'muted' : ''}`}
          onClick={onToggleMute}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          <span>{muted ? '🔇' : '🔊'}</span>
          <span>{muted ? 'SOUND OFF' : 'SOUND ON'}</span>
        </button>
      </div>

      <div className="menu-center">
        <div className="story-pill">YEAR 2099 • AI LOCKDOWN</div>
        <h1 className="neon-logo">
          NEON <span className="rush-word">RUSH</span>
        </h1>
        <div className="neon-subtitle">CYBER RUNNER</div>
        <p className="menu-lore">
          An autonomous AI seized the metropolis. Sprint across neon highways, dodge relentless security drones, collect energy coins, and outrun the Core.
        </p>

        <div className="play-cta-wrap">
          <button type="button" className="btn-play" onClick={onPlay}>
            <span>▶</span>
            <span>PLAY</span>
          </button>
          <span className="hud-swipe-hint">ACTIVE RUNNER: {selectedCharacterName}</span>
        </div>
      </div>

      <div className="menu-dock">
        <button type="button" className="dock-btn accent" onClick={onOpenCharacters}>
          <span>⚡</span>
          <span>CHARACTERS</span>
        </button>
        <button type="button" className="dock-btn" onClick={onOpenHighScores}>
          <span>🏆</span>
          <span>HIGH SCORES</span>
        </button>
        <button type="button" className="dock-btn" onClick={onOpenHowToPlay}>
          <span>🎮</span>
          <span>HOW TO PLAY</span>
        </button>
        <button type="button" className="dock-btn" onClick={onOpenSettings}>
          <span>⚙</span>
          <span>SETTINGS</span>
        </button>
        <button type="button" className="dock-btn" onClick={onOpenCredits}>
          <span>✦</span>
          <span>CREDITS</span>
        </button>
      </div>
    </div>
  );
};
