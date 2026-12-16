import { useEffect, useState } from 'react';
import {
  AI_DIFFICULTY_OPTIONS,
  AI_DIFFICULTY_STORAGE_KEY,
  AIDifficultyId,
  AIDifficultyOption,
  readInitialAIDifficultyId,
} from '../ai/chessSearchEngine';

export { AI_DIFFICULTY_OPTIONS, readInitialAIDifficultyId };
export type { AIDifficultyId, AIDifficultyOption };

interface WizardChessDifficultyWindow {
  wizardChess?: {
    AI_DIFFICULTIES?: AIDifficultyOption[];
    setAIDifficulty?: (id: AIDifficultyId) => AIDifficultyOption | undefined;
    getAIDifficulty?: () => AIDifficultyOption | undefined;
  };
}

interface AIDifficultyPanelProps {
  open: boolean;
  onClose: () => void;
  activeDifficultyId: AIDifficultyId;
  onDifficultyChange: (id: AIDifficultyId) => void;
}

export default function AIDifficultyPanel({
  open,
  onClose,
  activeDifficultyId,
  onDifficultyChange,
}: AIDifficultyPanelProps) {
  const [options, setOptions] = useState<AIDifficultyOption[]>(AI_DIFFICULTY_OPTIONS);

  useEffect(() => {
    const win = window as unknown as WizardChessDifficultyWindow;
    if (
      Array.isArray(win.wizardChess?.AI_DIFFICULTIES) &&
      win.wizardChess.AI_DIFFICULTIES.length > 0
    ) {
      setOptions(win.wizardChess.AI_DIFFICULTIES);
    }
    const current = win.wizardChess?.getAIDifficulty?.();
    if (current?.id && current.id !== activeDifficultyId) {
      onDifficultyChange(current.id);
    }

    const handleDiffEvent = (e: Event) => {
      const custom = e as CustomEvent<{ difficulty?: AIDifficultyOption }>;
      const nextId = custom.detail?.difficulty?.id;
      if (nextId) {
        onDifficultyChange(nextId);
      }
    };

    window.addEventListener('wizardchess:aidifficulty', handleDiffEvent);
    return () => {
      window.removeEventListener('wizardchess:aidifficulty', handleDiffEvent);
    };
  }, [activeDifficultyId, onDifficultyChange]);

  const handleSelectDifficulty = (id: AIDifficultyId) => {
    const win = window as unknown as WizardChessDifficultyWindow;
    if (win.wizardChess?.setAIDifficulty) {
      win.wizardChess.setAIDifficulty(id);
    } else {
      try {
        localStorage.setItem(AI_DIFFICULTY_STORAGE_KEY, id);
      } catch {
        // ignore storage errors
      }
    }
    onDifficultyChange(id);
  };

  return (
    <aside
      id="ai-difficulty-panel"
      className={`ai-difficulty-panel ${open ? 'open' : ''}`}
      aria-label="AI Opponent Difficulty"
      aria-hidden={!open}
    >
      <div className="ai-diff-header">
        <div>
          <h2 className="ai-diff-title">AI Difficulty</h2>
          <p className="ai-diff-sub">Tune engine search depth &amp; positional evaluation</p>
        </div>
        <button
          type="button"
          className="ai-diff-close"
          id="btn-ai-diff-close"
          onClick={onClose}
          aria-label="Close AI Difficulty Selector"
        >
          Close
        </button>
      </div>

      <div
        className="ai-diff-options"
        role="radiogroup"
        aria-label="Single-player AI difficulty tiers"
      >
        {options.map((tier) => {
          const isActive = tier.id === activeDifficultyId;
          return (
            <button
              key={tier.id}
              type="button"
              id={`ai-diff-opt-${tier.id}`}
              role="radio"
              aria-checked={isActive}
              className={`ai-diff-option ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectDifficulty(tier.id)}
            >
              <span
                className="ai-diff-emblem"
                style={{
                  borderColor: tier.accentColor,
                  color: tier.accentColor,
                  boxShadow: isActive ? `0 0 12px ${tier.accentColor}44` : 'none',
                }}
                aria-hidden="true"
              >
                {tier.sigil}
              </span>

              <span className="ai-diff-info">
                <span className="ai-diff-name-row">
                  <span className="ai-diff-name">{tier.name}</span>
                  <span className="ai-diff-depth">{tier.depthLabel}</span>
                </span>
                <span className="ai-diff-desc">{tier.subtitle}</span>
                <span className="ai-diff-heuristic">Eval: {tier.heuristicLabel}</span>
              </span>

              <span className="ai-diff-state" aria-hidden="true">
                {isActive ? '✓ Active' : 'Select'}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
