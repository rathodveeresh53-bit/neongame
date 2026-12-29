import React from 'react';
import type { SaveData } from '../game/types';

interface HighScoresModalProps {
  save: SaveData;
  onClear: () => void;
  onClose: () => void;
}

export const HighScoresModal: React.FC<HighScoresModalProps> = ({ save, onClear, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">HIGH SCORES</div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-box-label">BEST SCORE</div>
            <div className="stat-box-val cyan">{save.bestScore.toLocaleString()}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">BEST DISTANCE</div>
            <div className="stat-box-val">{save.bestDistance.toLocaleString()}m</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">TOTAL RUNS</div>
            <div className="stat-box-val magenta">{save.totalRuns.toLocaleString()}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">TOTAL COINS</div>
            <div className="stat-box-val amber">{save.totalCoins.toLocaleString()}</div>
          </div>
        </div>

        {save.highScores.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#9db0d4', padding: '18px 0' }}>
            No runs recorded yet. Hit PLAY and set your first record!
          </div>
        ) : (
          <div className="score-table">
            {save.highScores.map((entry, idx) => (
              <div key={entry.id} className={`score-row ${idx === 0 ? 'top' : ''}`}>
                <div className="score-rank">#{idx + 1}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{entry.score.toLocaleString()}</div>
                  <div style={{ fontSize: '0.78rem', color: '#9db0d4' }}>
                    {entry.stageName} • {entry.date}
                  </div>
                </div>
                <div style={{ fontSize: '0.88rem', color: '#cbd9f5' }}>{entry.distance}m</div>
                <div style={{ fontSize: '0.88rem', color: '#ffbe0b' }}>🪙 {entry.coins}</div>
              </div>
            ))}
          </div>
        )}

        <div className="btn-row">
          {save.highScores.length > 0 && (
            <button type="button" className="btn-secondary btn-danger" onClick={onClear}>
              CLEAR RECORDS
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onClose}>
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
