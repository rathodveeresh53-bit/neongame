import React from 'react';
import type { HudSnapshot } from '../game/types';

interface GameOverScreenProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({ hud, onPlayAgain, onMainMenu }) => {
  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <div className="gameover-title">GAME OVER</div>
        {hud.crashCause && <div className="gameover-cause">INTERCEPTED BY {hud.crashCause}</div>}
        {hud.isNewBest && <div className="new-best-badge">★ NEW BEST SCORE ★</div>}

        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-box-label">FINAL SCORE</div>
            <div className="stat-box-val cyan">{hud.score.toLocaleString()}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">BEST SCORE</div>
            <div className="stat-box-val magenta">{hud.bestScore.toLocaleString()}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">DISTANCE</div>
            <div className="stat-box-val">{hud.distance.toLocaleString()}m</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">COINS COLLECTED</div>
            <div className="stat-box-val amber">+{hud.coins.toLocaleString()}</div>
          </div>
        </div>

        <div className="setting-row-inline" style={{ justifyContent: 'center' }}>
          <span className="setting-label" style={{ color: '#9db0d4' }}>
            REACHED STAGE {hud.stageIndex + 1}: {hud.stageName.toUpperCase()}
          </span>
        </div>

        <div className="btn-row">
          <button type="button" className="btn-primary" onClick={onPlayAgain}>
            ↻ PLAY AGAIN
          </button>
          <button type="button" className="btn-secondary" onClick={onMainMenu}>
            ⌂ MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
