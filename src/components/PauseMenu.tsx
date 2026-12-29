import React from 'react';
import type { GameSettings } from '../game/types';

interface PauseMenuProps {
  settings: GameSettings;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  settings,
  onResume,
  onRestart,
  onMainMenu,
  onUpdateSettings,
}) => {
  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <div className="modal-header">
          <div className="modal-title">PAUSED</div>
          <button type="button" className="modal-close" onClick={onResume} aria-label="Resume">
            ✕
          </button>
        </div>

        <div className="setting-row-inline">
          <span className="setting-label">AUDIO</span>
          <button
            type="button"
            className={`toggle-btn ${!settings.muted ? 'on' : ''}`}
            onClick={() => onUpdateSettings({ muted: !settings.muted })}
          >
            {settings.muted ? 'MUTED' : 'ACTIVE'}
          </button>
        </div>

        <div className="setting-row">
          <div className="setting-row-inline">
            <span className="setting-label">MUSIC VOLUME</span>
            <span className="setting-label">{Math.round(settings.musicVolume * 100)}%</span>
          </div>
          <input
            type="range"
            className="neon-slider"
            min={0}
            max={1}
            step={0.01}
            value={settings.musicVolume}
            onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
          />
        </div>

        <div className="setting-row">
          <div className="setting-row-inline">
            <span className="setting-label">SFX VOLUME</span>
            <span className="setting-label">{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            className="neon-slider"
            min={0}
            max={1}
            step={0.01}
            value={settings.sfxVolume}
            onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
          />
        </div>

        <button type="button" className="btn-primary" onClick={onResume}>
          ▶ RESUME
        </button>
        <div className="btn-row">
          <button type="button" className="btn-secondary" onClick={onRestart}>
            ↻ RESTART
          </button>
          <button type="button" className="btn-secondary" onClick={onMainMenu}>
            ⌂ MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
