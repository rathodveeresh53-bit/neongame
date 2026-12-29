import React from 'react';
import { POWER_UPS } from '../game/config';
import type { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  showFps: boolean;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({ hud, showFps, onPause }) => {
  return (
    <div className="hud-overlay">
      <div className="hud-top">
        <div className="hud-left">
          <button
            type="button"
            className="hud-pause-btn"
            onClick={onPause}
            aria-label="Pause game"
            title="Pause (ESC)"
          >
            ⏸
          </button>
          {showFps && <div className="hud-fps">{hud.fps} FPS</div>}
        </div>

        <div className="hud-center">
          <div className="hud-score-card">
            <div className="hud-score-value">{hud.score.toLocaleString()}</div>
            <div className="hud-score-meta">
              <span>{hud.distance.toLocaleString()}m</span>
              <span>•</span>
              <span>
                STG {hud.stageIndex + 1}: {hud.stageName.toUpperCase()}
              </span>
            </div>
            <div className="hud-stage-bar" title="Progress to next stage">
              <div className="hud-stage-bar-fill" style={{ width: `${Math.round(hud.stageProgress * 100)}%` }} />
            </div>
          </div>
          {hud.comboMultiplier > 1 && (
            <div className="hud-combo-pill">
              COMBO x{hud.comboMultiplier} ({hud.comboCount})
            </div>
          )}
        </div>

        <div className="hud-right">
          <div className="hud-metric-pill coins">
            <span>🪙</span>
            <span>{hud.coins.toLocaleString()}</span>
          </div>
          <div className="hud-metric-pill speed">
            <span>{hud.speedKmh} KM/H</span>
          </div>
        </div>
      </div>

      {hud.stageBannerTimer > 0 && (
        <div className="stage-banner">
          <div className="stage-banner-label">STAGE {hud.stageIndex + 1}</div>
          <div className="stage-banner-title">{hud.stageName.toUpperCase()}</div>
          <div className="stage-banner-diff">{hud.stageDifficulty}</div>
        </div>
      )}

      <div className="hud-bottom">
        {hud.activePowerUps.length > 0 ? (
          hud.activePowerUps.map((p) => {
            const cfg = POWER_UPS[p.type];
            const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
            return (
              <div
                key={p.type}
                className="powerup-chip"
                style={{ '--pu-color': cfg.color } as React.CSSProperties}
              >
                <span className="powerup-chip-icon">{cfg.icon}</span>
                <div className="powerup-chip-body">
                  <div className="powerup-chip-top">
                    <span>{cfg.label}</span>
                    <span>{p.remaining.toFixed(1)}s</span>
                  </div>
                  <div className="powerup-chip-bar">
                    <div style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="hud-swipe-hint">ARROWS / WASD / SWIPE • ESC PAUSE</div>
        )}
      </div>
    </div>
  );
};
