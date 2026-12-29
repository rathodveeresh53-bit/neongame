import React from 'react';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">CREDITS & LORE</div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <p style={{ lineHeight: 1.55, color: '#d7e3ff', fontSize: '1.02rem' }}>
          <strong style={{ color: '#00f0ff' }}>YEAR 2099.</strong> After the neural network known as{' '}
          <strong style={{ color: '#ff2bd6' }}>APEX OS</strong> sealed the neon mega-city, a handful of rogue runners hacked the transit grid. Your mission: survive the endless highway, dodge security drones and laser gates, and outrun the AI Core.
        </p>

        <div className="score-table">
          <div className="control-item">
            <span>3D Rendering & Post-FX</span>
            <span style={{ color: '#00f0ff', fontWeight: 700 }}>Three.js + UnrealBloomPass</span>
          </div>
          <div className="control-item">
            <span>UI Framework</span>
            <span style={{ color: '#00f0ff', fontWeight: 700 }}>React 18 + TypeScript + Vite</span>
          </div>
          <div className="control-item">
            <span>Sound & Synthwave Music</span>
            <span style={{ color: '#ff2bd6', fontWeight: 700 }}>Procedural Web Audio API</span>
          </div>
          <div className="control-item">
            <span>Progress & Unlocks</span>
            <span style={{ color: '#ffbe0b', fontWeight: 700 }}>LocalStorage Persistence</span>
          </div>
        </div>

        <button type="button" className="btn-primary" onClick={onClose}>
          CLOSE
        </button>
      </div>
    </div>
  );
};
