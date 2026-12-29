import React from 'react';
import { POWER_UP_LIST, STAGES } from '../game/config';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">HOW TO PLAY</div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div>
          <div className="setting-label" style={{ marginBottom: 8 }}>
            CONTROLS (DESKTOP & MOBILE)
          </div>
          <div className="controls-grid">
            <div className="control-item">
              <span>Move Left / Swipe Left</span>
              <span className="kbd">← / A</span>
            </div>
            <div className="control-item">
              <span>Move Right / Swipe Right</span>
              <span className="kbd">→ / D</span>
            </div>
            <div className="control-item">
              <span>Jump Barriers / Swipe Up</span>
              <span className="kbd">↑ / W / SPACE</span>
            </div>
            <div className="control-item">
              <span>Slide Gates / Swipe Down</span>
              <span className="kbd">↓ / S</span>
            </div>
            <div className="control-item">
              <span>Pause / Resume</span>
              <span className="kbd">ESC / P</span>
            </div>
            <div className="control-item">
              <span>Fast-Drop Slide</span>
              <span className="kbd">↓ IN AIR</span>
            </div>
          </div>
        </div>

        <div>
          <div className="setting-label" style={{ marginBottom: 8 }}>
            POWER-UPS
          </div>
          <div className="pu-legend-grid">
            {POWER_UP_LIST.map((p) => (
              <div key={p.type} className="pu-legend-item">
                <span style={{ fontSize: '1.45rem' }}>{p.icon}</span>
                <div>
                  <strong style={{ color: p.color }}>{p.label}</strong>
                  <span style={{ color: '#c4d2ef' }}>{p.description}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="setting-label" style={{ marginBottom: 8 }}>
            5 PROGRESSION STAGES
          </div>
          <div className="stage-chips">
            {STAGES.map((s) => (
              <div
                key={s.index}
                className="stage-chip"
                style={{ borderColor: `${s.palette.primaryNeon}66` }}
              >
                <strong style={{ color: s.palette.primaryNeon }}>S{s.index + 1}</strong> {s.name}{' '}
                <span style={{ color: '#9db0d4' }}>({s.startDistance}m)</span>
              </div>
            ))}
          </div>
        </div>

        <button type="button" className="btn-primary" onClick={onClose}>
          GOT IT
        </button>
      </div>
    </div>
  );
};
