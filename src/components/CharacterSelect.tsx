import React from 'react';
import { CHARACTERS } from '../game/config';

interface CharacterSelectProps {
  totalCoins: number;
  unlockedIds: string[];
  selectedId: string;
  onSelect: (id: string) => void;
  onUnlock: (id: string) => void;
  onBack: () => void;
  onPlay: () => void;
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  totalCoins,
  unlockedIds,
  selectedId,
  onSelect,
  onUnlock,
  onBack,
  onPlay,
}) => {
  const activeChar = CHARACTERS.find((c) => c.id === selectedId) ?? CHARACTERS[0];

  return (
    <div className="character-overlay">
      <div className="menu-topbar">
        <button type="button" className="icon-btn" onClick={onBack}>
          ← BACK
        </button>
        <div className="modal-title">CYBER RUNNERS</div>
        <div className="stat-chip coins">
          <span>🪙</span>
          <strong>{totalCoins.toLocaleString()}</strong>
        </div>
      </div>

      <div className="character-bottom-tray">
        <div className="character-cards">
          {CHARACTERS.map((char) => {
            const unlocked = unlockedIds.includes(char.id);
            const selected = char.id === selectedId;
            const canAfford = totalCoins >= char.cost;

            return (
              <div
                key={char.id}
                className={`char-card ${selected ? 'selected' : ''}`}
                style={
                  {
                    '--char-color': char.primaryColor,
                    '--char-secondary': char.secondaryColor,
                  } as React.CSSProperties
                }
                onClick={() => {
                  if (unlocked) onSelect(char.id);
                  else if (canAfford) onUnlock(char.id);
                }}
              >
                <div className="char-swatch" />
                <div className="char-name">{char.name}</div>
                <div className="char-code">{char.codename}</div>
                <div className="char-perk">{char.perk}</div>
                {unlocked ? (
                  <div className="char-action-tag">{selected ? '● EQUIPPED' : 'SELECT'}</div>
                ) : (
                  <div className="char-action-tag locked">
                    {canAfford ? `UNLOCK • 🪙 ${char.cost}` : `LOCKED • 🪙 ${char.cost}`}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button type="button" className="btn-play" onClick={onPlay}>
          <span>▶</span>
          <span>RUN AS {activeChar.name}</span>
        </button>
      </div>
    </div>
  );
};
