import { useEffect, useMemo, useRef, useState } from 'react';

export interface ChessHistoryMove {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  pieceType: string;
  from: string;
  to: string;
  san: string;
  capture: boolean;
  capturedType?: string | null;
}

interface MoveHistoryPanelProps {
  open: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
}

interface MovePairRow {
  moveNumber: number;
  white: ChessHistoryMove;
  black?: ChessHistoryMove;
}

interface WizardChessHistoryWindow {
  wizardChess?: {
    getMoveHistory?: () => ChessHistoryMove[];
  };
}

function CaptureSwordsIcon() {
  return (
    <svg
      className="mh-capture-icon"
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 2.5l8.5 8.5" />
      <path d="M10.5 7.5l-3 3" />
      <path d="M11.5 11.5l2 2" />
      <path d="M13.5 2.5l-8.5 8.5" />
      <path d="M5.5 7.5l3 3" />
      <path d="M4.5 11.5l-2 2" />
    </svg>
  );
}

function formatMoveTooltip(move: ChessHistoryMove): string {
  if (move.capture) {
    const victim = move.capturedType
      ? ` (captured ${move.capturedType})`
      : ' (capture)';
    return `${move.from} × ${move.to}${victim}`;
  }
  return `${move.from} to ${move.to}`;
}

function buildPgnText(moves: ChessHistoryMove[]): string {
  const tokens: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const wMove = moves[i];
    const bMove = moves[i + 1];
    const num = wMove.moveNumber;
    if (bMove) {
      tokens.push(`${num}. ${wMove.san} ${bMove.san}`);
    } else {
      tokens.push(`${num}. ${wMove.san}`);
    }
  }
  return tokens.join(' ');
}

export default function MoveHistoryPanel({
  open,
  onClose,
  onCountChange,
}: MoveHistoryPanelProps) {
  const [moves, setMoves] = useState<ChessHistoryMove[]>(() => {
    const win = window as unknown as WizardChessHistoryWindow;
    return win.wizardChess?.getMoveHistory?.() || [];
  });
  const [selectedPly, setSelectedPly] = useState<number | null>(null);
  const [userScrolledUp, setUserScrolledUp] = useState(false);
  const [copied, setCopied] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const win = window as unknown as WizardChessHistoryWindow;
    const initial = win.wizardChess?.getMoveHistory?.();
    if (Array.isArray(initial)) {
      setMoves(initial);
    }

    const handleHistory = (e: Event) => {
      const custom = e as CustomEvent<{ moves?: ChessHistoryMove[] }>;
      const next = Array.isArray(custom.detail?.moves)
        ? custom.detail.moves
        : win.wizardChess?.getMoveHistory?.() || [];
      setMoves(next);
      setSelectedPly(next.length > 0 ? next[next.length - 1].ply : null);
    };

    const handleReset = () => {
      setMoves([]);
      setSelectedPly(null);
      setUserScrolledUp(false);
    };

    window.addEventListener('wizardchess:history', handleHistory);
    window.addEventListener('wizardchess:reset', handleReset);
    return () => {
      window.removeEventListener('wizardchess:history', handleHistory);
      window.removeEventListener('wizardchess:reset', handleReset);
    };
  }, []);

  useEffect(() => {
    onCountChange?.(moves.length);
  }, [moves.length, onCountChange]);

  // Auto-scroll to the latest move unless user scrolled up to read earlier moves
  useEffect(() => {
    if (!open || userScrolledUp) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [moves.length, open, userScrolledUp]);

  const rows = useMemo<MovePairRow[]>(() => {
    const grouped: MovePairRow[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      grouped.push({
        moveNumber: moves[i].moveNumber,
        white: moves[i],
        black: moves[i + 1],
      });
    }
    return grouped;
  }, [moves]);

  const inspectedMove = useMemo(() => {
    if (moves.length === 0) return null;
    if (selectedPly !== null) {
      return moves.find((m) => m.ply === selectedPly) || moves[moves.length - 1];
    }
    return moves[moves.length - 1];
  }, [moves, selectedPly]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setUserScrolledUp(distanceFromBottom > 18);
  };

  const handleJumpLatest = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setUserScrolledUp(false);
    if (moves.length > 0) {
      setSelectedPly(moves[moves.length - 1].ply);
    }
  };

  const handleCopyPgn = async () => {
    const pgn = buildPgnText(moves);
    if (!pgn) return;
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside
      id="move-history-panel"
      className={`move-history-panel ${open ? 'open' : ''}`}
      aria-label="Move History"
      aria-hidden={!open}
    >
      <div className="move-history-header">
        <div>
          <h2 className="move-history-title">Move History</h2>
          <p className="move-history-sub">
            {moves.length === 0
              ? 'Opening position · Algebraic log'
              : `${moves.length} ${moves.length === 1 ? 'half-move' : 'half-moves'} · ${rows.length} ${rows.length === 1 ? 'turn' : 'turns'}`}
          </p>
        </div>
        <button
          type="button"
          className="move-history-close"
          id="btn-move-history-close"
          onClick={onClose}
          aria-label="Close Move History"
        >
          Close
        </button>
      </div>

      <div
        id="move-history-list"
        ref={listRef}
        className="move-history-list"
        onScroll={handleListScroll}
      >
        {rows.length === 0 ? (
          <div className="move-history-empty">
            No moves played yet. Select any white or black piece on the board to begin recording algebraic notation.
          </div>
        ) : (
          <table className="move-history-table">
            <thead>
              <tr>
                <th scope="col" className="mh-col-num">#</th>
                <th scope="col" className="mh-col-side">White</th>
                <th scope="col" className="mh-col-side">Black</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isWhiteLatest = row.white.ply === moves.length;
                const isWhiteSelected = inspectedMove?.ply === row.white.ply;
                const isBlackLatest = row.black?.ply === moves.length;
                const isBlackSelected = row.black && inspectedMove?.ply === row.black.ply;

                return (
                  <tr key={row.moveNumber} className="mh-row">
                    <td className="mh-num">{row.moveNumber}.</td>
                    <td className="mh-cell">
                      <button
                        type="button"
                        className={`mh-move-btn ${row.white.capture ? 'is-capture' : ''} ${isWhiteSelected ? 'selected' : ''} ${isWhiteLatest ? 'latest' : ''}`}
                        onClick={() => setSelectedPly(row.white.ply)}
                        title={formatMoveTooltip(row.white)}
                      >
                        <span className="mh-move-san">{row.white.san}</span>
                        {row.white.capture && (
                          <span className="mh-capture-badge" title="Capture move">
                            <CaptureSwordsIcon />
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="mh-cell">
                      {row.black ? (
                        <button
                          type="button"
                          className={`mh-move-btn ${row.black.capture ? 'is-capture' : ''} ${isBlackSelected ? 'selected' : ''} ${isBlackLatest ? 'latest' : ''}`}
                          onClick={() => setSelectedPly(row.black!.ply)}
                          title={formatMoveTooltip(row.black)}
                        >
                          <span className="mh-move-san">{row.black.san}</span>
                          {row.black.capture && (
                            <span className="mh-capture-badge" title="Capture move">
                              <CaptureSwordsIcon />
                            </span>
                          )}
                        </button>
                      ) : (
                        <span className="mh-pending">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="move-history-footer">
        <div className="mh-inspected-meta">
          {inspectedMove ? (
            <>
              <span>
                {inspectedMove.moveNumber}
                {inspectedMove.color === 'w' ? '.' : '...'} {inspectedMove.san}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {inspectedMove.from} {inspectedMove.capture ? '×' : '→'} {inspectedMove.to}
              </span>
              {inspectedMove.capture && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="mh-meta-capture">
                    <CaptureSwordsIcon />
                    <span>
                      {inspectedMove.capturedType
                        ? `Captured ${inspectedMove.capturedType}`
                        : 'Capture'}
                    </span>
                  </span>
                </>
              )}
            </>
          ) : (
            <span>Standard Algebraic Notation</span>
          )}
        </div>

        <div className="mh-footer-actions">
          {userScrolledUp && moves.length > 0 && (
            <button
              type="button"
              className="mh-action-btn"
              onClick={handleJumpLatest}
            >
              Latest
            </button>
          )}
          <button
            type="button"
            id="btn-copy-pgn"
            className="mh-action-btn"
            disabled={moves.length === 0}
            onClick={handleCopyPgn}
          >
            {copied ? 'Copied' : 'Copy Log'}
          </button>
        </div>
      </div>
    </aside>
  );
}
