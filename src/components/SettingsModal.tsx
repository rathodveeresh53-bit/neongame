import React from 'react';
import type { GameSettings, QualityLevel } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onClose: () => void;
}

const QUALITIES: { id: QualityLevel; label: string }[] = [
  { id: 'low', label: 'LOW' },
  { id: 'medium', label: 'MEDIUM' },
  { id: 'high', label: 'HIGH' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onUpdate, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">SETTINGS</div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="setting-row-inline">
          <span className="setting-label">MASTER SOUND</span>
          <button
            type="button"
            className={`toggle-btn ${!settings.muted ? 'on' : ''}`}
            onClick={() => onUpdate({ muted: !settings.muted })}
          >
            {settings.muted ? 'OFF' : 'ON'}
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
            onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) })}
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
            onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) })}
          />
        </div>

        <div className="setting-row">
          <span className="setting-label">GRAPHICS QUALITY</span>
          <div className="segmented-group">
            {QUALITIES.map((q) => (
              <button
                key={q.id}
                type="button"
                className={`seg-btn ${settings.quality === q.id ? 'active' : ''}`}
                onClick={() => onUpdate({ quality: q.id })}
              >
                {q.label}
              </button>
            ))}
          </div>
          <span style={{ fontSize: '0.82rem', color: '#9db0d4' }}>
            Low disables bloom & shadows for smooth mobile performance. High enables full neon bloom and soft shadows.
          </span>
        </div>

        <div className="setting-row-inline">
          <span className="setting-label">CAMERA SHAKE</span>
          <button
            type="button"
            className={`toggle-btn ${settings.cameraShake ? 'on' : ''}`}
            onClick={() => onUpdate({ cameraShake: !settings.cameraShake })}
          >
            {settings.cameraShake ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="setting-row-inline">
          <span className="setting-label">SHOW FPS COUNTER</span>
          <button
            type="button"
            className={`toggle-btn ${settings.showFps ? 'on' : ''}`}
            onClick={() => onUpdate({ showFps: !settings.showFps })}
          >
            {settings.showFps ? 'ON' : 'OFF'}
          </button>
        </div>

        <button type="button" className="btn-primary" onClick={onClose}>
          DONE
        </button>
      </div>
    </div>
  );
};
