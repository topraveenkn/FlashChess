import { useEffect } from 'react';
import type { GothicHintData } from '../graphics/gothicRuneVisuals';

interface GothicHintCardProps {
  hint: GothicHintData | null;
  onExecute: () => void;
  onDismiss: () => void;
}

export default function GothicHintCard({
  hint,
  onExecute,
  onDismiss,
}: GothicHintCardProps) {
  useEffect(() => {
    if (!hint) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      } else if (e.key === 'Enter') {
        const target = e.target as HTMLElement | null;
        if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        onExecute();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [hint, onExecute, onDismiss]);

  if (!hint) return null;

  return (
    <div
      id="gothic-hint-card"
      className="gothic-hint-card"
      role="region"
      aria-label="Sanctum Oracle Move Hint"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="hint-card-header">
        <div className="hint-card-title-group">
          <span className="hint-rune-icon" aria-hidden="true">
            {hint.runicGlyph}
          </span>
          <div>
            <div className="hint-card-badge">Sanctum Oracle</div>
            <h4 className="hint-card-tactical-title">{hint.title}</h4>
          </div>
        </div>
        <button
          type="button"
          className="hint-card-close"
          id="btn-hint-card-close"
          onClick={onDismiss}
          title="Dismiss Hint [Esc]"
          aria-label="Close Hint"
        >
          ✕
        </button>
      </div>

      <div className="hint-card-body">
        <div className="hint-card-move-row">
          <div className="hint-san-badge">
            <span className="hint-san-notation">{hint.san}</span>
            <span className="hint-sq-transition">
              {hint.fromSquare} → {hint.toSquare}
            </span>
          </div>

          <div className="hint-tags">
            {hint.isCheck && (
              <span className="hint-tag check" title="Delivers Check">
                Check
              </span>
            )}
            {hint.isCapture && (
              <span className="hint-tag capture" title="Capture Move">
                Capture {hint.capturedType ? `(${hint.capturedType})` : ''}
              </span>
            )}
            {hint.isCastle && (
              <span className="hint-tag castle" title="Castling Move">
                Castling
              </span>
            )}
          </div>
        </div>

        <p className="hint-card-description">{hint.description}</p>
      </div>

      <div className="hint-card-actions">
        <button
          type="button"
          id="btn-hint-execute"
          className="hint-action-btn primary"
          onClick={onExecute}
          title="Execute this recommended move immediately [Enter]"
        >
          <svg
            className="hint-btn-icon"
            viewBox="0 0 16 16"
            width="12"
            height="12"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M4 2.5l9 5.5-9 5.5v-11z" />
          </svg>
          <span>Execute Move</span>
        </button>

        <button
          type="button"
          id="btn-hint-dismiss"
          className="hint-action-btn secondary"
          onClick={onDismiss}
          title="Dismiss glowing runes [Esc]"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
