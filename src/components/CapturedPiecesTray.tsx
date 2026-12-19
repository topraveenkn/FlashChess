import { useEffect, useId, useMemo, useState } from 'react';
import type { ChessHistoryMove } from './MoveHistoryPanel';
import type { BoardThemeId } from './BoardThemePanel';

export type CapturedPieceType = 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';

interface CapturedPiecesTrayProps {
  activeThemeId: BoardThemeId;
}

interface WizardChessCaptureWindow {
  wizardChess?: {
    getMoveHistory?: () => ChessHistoryMove[];
    getState?: () => { boardThemeId?: string };
  };
}

interface CapturedItem {
  id: string;
  ply: number;
  type: CapturedPieceType;
  victimColor: 'w' | 'b';
  capturedBy: 'w' | 'b';
  value: number;
  san: string;
}

const PIECE_ORDER: CapturedPieceType[] = ['queen', 'rook', 'bishop', 'knight', 'pawn'];

const PIECE_META: Record<CapturedPieceType, { label: string; value: number }> = {
  queen: { label: 'Queen', value: 9 },
  rook: { label: 'Rook', value: 5 },
  bishop: { label: 'Bishop', value: 3 },
  knight: { label: 'Knight', value: 3 },
  pawn: { label: 'Pawn', value: 1 },
};

function normalizeCapturedType(raw?: string | null): CapturedPieceType {
  const key = (raw || 'pawn').toLowerCase();
  if (key === 'queen' || key === 'rook' || key === 'bishop' || key === 'knight' || key === 'pawn') {
    return key;
  }
  return 'pawn';
}

/**
 * Miniature 3D-shaded sculpted stone chess statuette rendered with directional
 * key-light gradients, bevel rim highlights, and carved plinth base shadow.
 */
function StoneMiniatureSvg({
  type,
  color,
}: {
  type: CapturedPieceType;
  color: 'w' | 'b';
}) {
  const uid = useId().replace(/:/g, '');
  const isWhite = color === 'w';
  const bodyGradId = `cm-body-${uid}`;
  const sheenGradId = `cm-sheen-${uid}`;
  const rimColor = isWhite ? '#fff8e7' : '#9aa6bf';
  const strokeColor = isWhite ? 'rgba(38, 30, 20, 0.78)' : 'rgba(205, 214, 232, 0.48)';
  const baseShade = isWhite ? '#9c8f78' : '#080b11';

  return (
    <svg
      className={`cap-mini-svg ${isWhite ? 'is-white-stone' : 'is-black-stone'}`}
      viewBox="0 0 36 44"
      width="24"
      height="30"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {isWhite ? (
            <>
              <stop offset="0%" stopColor="#fdf8ee" />
              <stop offset="48%" stopColor="#e3d8c4" />
              <stop offset="100%" stopColor="#9f927c" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#5a657b" />
              <stop offset="42%" stopColor="#262d3c" />
              <stop offset="100%" stopColor="#0a0d14" />
            </>
          )}
        </linearGradient>
        <linearGradient id={sheenGradId} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={rimColor} stopOpacity={isWhite ? '0.9' : '0.42'} />
          <stop offset="55%" stopColor={rimColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle contact shadow grounding the statuette onto the stone plinth */}
      <ellipse cx="18" cy="40.5" rx="11.5" ry="2.6" fill={baseShade} opacity="0.58" />

      {type === 'pawn' && (
        <g stroke={strokeColor} strokeWidth="1" strokeLinejoin="round">
          <circle cx="18" cy="14" r="5.6" fill={`url(#${bodyGradId})`} />
          <path
            d="M14.2 19.6h7.6l1 4.2-2.2 1.2 1.6 9.8H13.8l1.6-9.8-2.2-1.2z"
            fill={`url(#${bodyGradId})`}
          />
          <rect x="10.2" y="34.5" width="15.6" height="3.2" rx="1.2" fill={`url(#${bodyGradId})`} />
          <path d="M8.8 37.6h18.4v2.2H8.8z" fill={`url(#${bodyGradId})`} />
          <circle cx="16.2" cy="12.2" r="2.1" fill={`url(#${sheenGradId})`} stroke="none" />
        </g>
      )}

      {type === 'rook' && (
        <g stroke={strokeColor} strokeWidth="1" strokeLinejoin="round">
          <path
            d="M9.5 8h3.8v3.2h3V8h3.4v3.2h3V8h3.8v6.8l-3.2 2.4v14.8l2.5 2.5H10.2l2.5-2.5V17.2l-3.2-2.4z"
            fill={`url(#${bodyGradId})`}
          />
          <path d="M12.5 17.2h11" stroke={rimColor} strokeWidth="0.8" opacity="0.55" />
          <rect x="9.6" y="34.5" width="16.8" height="3.2" rx="1" fill={`url(#${bodyGradId})`} />
          <path d="M8 37.6h20v2.2H8z" fill={`url(#${bodyGradId})`} />
          <rect x="12.4" y="14.5" width="4.2" height="19.5" fill={`url(#${sheenGradId})`} stroke="none" />
        </g>
      )}

      {type === 'knight' && (
        <g stroke={strokeColor} strokeWidth="1" strokeLinejoin="round">
          <path
            d="M11 34.6c.4-5.4 1.6-9.5 3.6-12.6-2.4.4-4.1 1.4-5.2 2.2-.8-.6-.8-2.2.2-4.2 1.2-2.5 3.7-5.5 4.2-7.8l-1.3-3.6 3.5 1.8 1.6-2.1 1.8 2.4c3.6 1.5 6.4 5.2 6.8 10.7.3 4.8-1 9.5-2.2 13z"
            fill={`url(#${bodyGradId})`}
          />
          <circle cx="15.8" cy="14.2" r="1" fill={isWhite ? '#2d2417' : '#d8e0ef'} stroke="none" />
          <path
            d="M19.8 12.2c2.2 2.1 3.7 5.6 3.9 10"
            fill="none"
            stroke={rimColor}
            strokeWidth="0.9"
            opacity="0.52"
          />
          <rect x="9.6" y="34.5" width="16.8" height="3.2" rx="1" fill={`url(#${bodyGradId})`} />
          <path d="M8 37.6h20v2.2H8z" fill={`url(#${bodyGradId})`} />
        </g>
      )}

      {type === 'bishop' && (
        <g stroke={strokeColor} strokeWidth="1" strokeLinejoin="round">
          <circle cx="18" cy="7.2" r="2.1" fill={`url(#${bodyGradId})`} />
          <path
            d="M18 9.2c4.1 2.2 6.2 6 5.2 10.4-.5 2.1-1.9 3.6-3.1 4.2l1.8 10.8H14.1l1.8-10.8c-1.2-.6-2.6-2.1-3.1-4.2-1-4.4 1.1-8.2 5.2-10.4z"
            fill={`url(#${bodyGradId})`}
          />
          <path
            d="M16.2 12.8l4.4 4.2"
            stroke={isWhite ? '#3b3022' : '#cfd9eb'}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path d="M13.5 23.6h9" stroke={rimColor} strokeWidth="0.9" opacity="0.6" />
          <rect x="9.6" y="34.5" width="16.8" height="3.2" rx="1" fill={`url(#${bodyGradId})`} />
          <path d="M8 37.6h20v2.2H8z" fill={`url(#${bodyGradId})`} />
        </g>
      )}

      {type === 'queen' && (
        <g stroke={strokeColor} strokeWidth="1" strokeLinejoin="round">
          <circle cx="8.6" cy="11.2" r="1.8" fill={`url(#${bodyGradId})`} />
          <circle cx="13.2" cy="8.2" r="1.8" fill={`url(#${bodyGradId})`} />
          <circle cx="18" cy="6.8" r="2" fill={`url(#${bodyGradId})`} />
          <circle cx="22.8" cy="8.2" r="1.8" fill={`url(#${bodyGradId})`} />
          <circle cx="27.4" cy="11.2" r="1.8" fill={`url(#${bodyGradId})`} />
          <path
            d="M9.4 13.2l3.8 6.1 1-9.2 3.8 8.3 3.8-8.3 1 9.2 3.8-6.1-2.5 11.4 1.6 10H10.3l1.6-10z"
            fill={`url(#${bodyGradId})`}
          />
          <path d="M11.6 24.5h12.8" stroke="#d4af37" strokeWidth="1.15" opacity="0.88" />
          <rect x="9.2" y="34.5" width="17.6" height="3.2" rx="1.1" fill={`url(#${bodyGradId})`} />
          <path d="M7.6 37.6h20.8v2.2H7.6z" fill={`url(#${bodyGradId})`} />
        </g>
      )}
    </svg>
  );
}

function summarizeArmy(items: CapturedItem[]) {
  const counts: Record<CapturedPieceType, number> = {
    queen: 0,
    rook: 0,
    bishop: 0,
    knight: 0,
    pawn: 0,
  };
  let points = 0;
  for (const item of items) {
    counts[item.type] += 1;
    points += item.value;
  }
  return { counts, points, count: items.length };
}

export default function CapturedPiecesTray({ activeThemeId }: CapturedPiecesTrayProps) {
  const [moves, setMoves] = useState<ChessHistoryMove[]>(() => {
    const win = window as unknown as WizardChessCaptureWindow;
    return win.wizardChess?.getMoveHistory?.() || [];
  });
  const [resolvedTheme, setResolvedTheme] = useState<BoardThemeId>(activeThemeId);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  useEffect(() => {
    setResolvedTheme(activeThemeId);
  }, [activeThemeId]);

  useEffect(() => {
    const win = window as unknown as WizardChessCaptureWindow;
    const initialMoves = win.wizardChess?.getMoveHistory?.();
    if (Array.isArray(initialMoves)) {
      setMoves(initialMoves);
    }
    const initialTheme = win.wizardChess?.getState?.()?.boardThemeId;
    if (
      initialTheme === 'gothic-obsidian' ||
      initialTheme === 'aged-alabaster' ||
      initialTheme === 'bloodstone'
    ) {
      setResolvedTheme(initialTheme);
    }

    const handleHistory = (e: Event) => {
      const custom = e as CustomEvent<{ moves?: ChessHistoryMove[] }>;
      const next = Array.isArray(custom.detail?.moves)
        ? custom.detail.moves
        : win.wizardChess?.getMoveHistory?.() || [];
      setMoves(next);
    };

    const handleReset = () => {
      setMoves([]);
      setLedgerOpen(false);
    };

    const handleTheme = (e: Event) => {
      const custom = e as CustomEvent<{ theme?: { id?: BoardThemeId } }>;
      const id = custom.detail?.theme?.id;
      if (id === 'gothic-obsidian' || id === 'aged-alabaster' || id === 'bloodstone') {
        setResolvedTheme(id);
      }
    };

    window.addEventListener('wizardchess:history', handleHistory);
    window.addEventListener('wizardchess:reset', handleReset);
    window.addEventListener('wizardchess:boardtheme', handleTheme);
    return () => {
      window.removeEventListener('wizardchess:history', handleHistory);
      window.removeEventListener('wizardchess:reset', handleReset);
      window.removeEventListener('wizardchess:boardtheme', handleTheme);
    };
  }, []);

  useEffect(() => {
    if (!ledgerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLedgerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ledgerOpen]);

  const stats = useMemo(() => {
    const byWhite: CapturedItem[] = [];
    const byBlack: CapturedItem[] = [];

    for (const m of moves) {
      if (!m.capture) continue;
      const type = normalizeCapturedType(m.capturedType);
      const victimColor: 'w' | 'b' = m.color === 'w' ? 'b' : 'w';
      const entry: CapturedItem = {
        id: `${m.ply}-${victimColor}-${type}`,
        ply: m.ply,
        type,
        victimColor,
        capturedBy: m.color,
        value: PIECE_META[type].value,
        san: m.san,
      };
      if (m.color === 'w') byWhite.push(entry);
      else byBlack.push(entry);
    }

    const sortByValue = (a: CapturedItem, b: CapturedItem) =>
      PIECE_ORDER.indexOf(a.type) - PIECE_ORDER.indexOf(b.type) || a.ply - b.ply;
    byWhite.sort(sortByValue);
    byBlack.sort(sortByValue);

    const whiteSummary = summarizeArmy(byWhite);
    const blackSummary = summarizeArmy(byBlack);
    const totalPoints = whiteSummary.points + blackSummary.points;
    const whiteShare = totalPoints > 0 ? Math.round((whiteSummary.points / totalPoints) * 100) : 50;
    const blackShare = totalPoints > 0 ? 100 - whiteShare : 50;
    const diff = whiteSummary.points - blackSummary.points;

    let leadLabel = 'Even material';
    let leadSide: 'w' | 'b' | 'even' = 'even';
    if (diff > 0) {
      leadLabel = `White +${diff}`;
      leadSide = 'w';
    } else if (diff < 0) {
      leadLabel = `Black +${Math.abs(diff)}`;
      leadSide = 'b';
    }

    const lastCapturePly = moves.reduce((acc, m) => (m.capture ? Math.max(acc, m.ply) : acc), -1);

    return {
      byWhite,
      byBlack,
      whiteSummary,
      blackSummary,
      totalPoints,
      totalFallen: byWhite.length + byBlack.length,
      whiteShare,
      blackShare,
      diff,
      leadLabel,
      leadSide,
      lastCapturePly,
    };
  }, [moves]);

  // Stay hidden until the first capture occurs
  if (stats.totalFallen === 0) {
    return null;
  }

  return (
    <div
      className={`captured-tray-root theme-${resolvedTheme}`}
      aria-label="Captured pieces and material contrast"
    >
      {ledgerOpen && (
        <div
          className="cap-ledger"
          role="dialog"
          aria-label="Fallen pieces material contrast breakdown"
        >
          <div className="cap-ledger-header">
            <div>
              <h3 className="cap-ledger-title">Material Contrast</h3>
              <p className="cap-ledger-subtitle">
                {stats.totalFallen} fallen · {stats.totalPoints} pts captured · {stats.leadLabel}
              </p>
            </div>
            <button
              type="button"
              className="cap-ledger-close"
              onClick={() => setLedgerOpen(false)}
              aria-label="Close material breakdown"
            >
              Close
            </button>
          </div>

          <div className="cap-contrast-bar-wrap">
            <div className="cap-contrast-labels">
              <span className="cap-contrast-side">
                White captured <strong className="cap-num">{stats.whiteSummary.points} pts</strong> ({stats.whiteShare}%)
              </span>
              <span className="cap-contrast-side">
                Black captured <strong className="cap-num">{stats.blackSummary.points} pts</strong> ({stats.blackShare}%)
              </span>
            </div>
            <div className="cap-contrast-track" role="img" aria-label={`White ${stats.whiteShare} percent, Black ${stats.blackShare} percent of captured material`}>
              <div
                className="cap-contrast-fill is-white"
                style={{ width: `${stats.whiteShare}%` }}
              />
              <div
                className="cap-contrast-fill is-black"
                style={{ width: `${stats.blackShare}%` }}
              />
              <span className="cap-contrast-mid" aria-hidden="true" />
            </div>
          </div>

          <div className="cap-ledger-grid">
            <div className="cap-ledger-row is-head">
              <span>Piece</span>
              <span className="cap-num">Value</span>
              <span className="cap-num">By White</span>
              <span className="cap-num">By Black</span>
            </div>
            {PIECE_ORDER.map((type) => {
              const meta = PIECE_META[type];
              const wCount = stats.whiteSummary.counts[type];
              const bCount = stats.blackSummary.counts[type];
              return (
                <div
                  key={type}
                  className={`cap-ledger-row ${wCount === 0 && bCount === 0 ? 'is-dim' : ''}`}
                >
                  <span className="cap-ledger-piece-name">{meta.label}</span>
                  <span className="cap-num cap-muted">{meta.value}</span>
                  <span className="cap-num">
                    {wCount > 0 ? `${wCount} (${wCount * meta.value})` : '—'}
                  </span>
                  <span className="cap-num">
                    {bCount > 0 ? `${bCount} (${bCount * meta.value})` : '—'}
                  </span>
                </div>
              );
            })}
            <div className="cap-ledger-row is-total">
              <span>Total Fallen</span>
              <span className="cap-num cap-muted">{stats.totalFallen}</span>
              <span className="cap-num">
                {stats.whiteSummary.count} ({stats.whiteSummary.points} pts)
              </span>
              <span className="cap-num">
                {stats.blackSummary.count} ({stats.blackSummary.points} pts)
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="cap-tray-shell">
        {/* White captures shelf (fallen Black obsidian pieces on light travertine pedestals) */}
        <div className="cap-shelf" aria-label={`White captured ${stats.whiteSummary.count} pieces worth ${stats.whiteSummary.points} points`}>
          <div className="cap-shelf-meta">
            <span className="cap-shelf-label">White</span>
            <span className="cap-shelf-pts cap-num">{stats.whiteSummary.points} pts</span>
          </div>
          <div className="cap-pedestal-row">
            {stats.byWhite.length === 0 ? (
              <span className="cap-shelf-empty">—</span>
            ) : (
              stats.byWhite.map((item) => (
                <div
                  key={item.id}
                  className={`cap-pedestal is-light-plinth ${item.value >= 5 ? 'is-royal' : ''} ${item.ply === stats.lastCapturePly ? 'is-fresh' : ''}`}
                  title={`Black ${PIECE_META[item.type].label} (${item.value} pts) — ${item.san}`}
                >
                  <span className="cap-mini-wrap">
                    <StoneMiniatureSvg type={item.type} color="b" />
                  </span>
                  <span className="cap-plinth-top" aria-hidden="true" />
                  <span className="cap-plinth-front" aria-hidden="true" />
                  <span className="cap-plinth-shadow" aria-hidden="true" />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center Material Contrast Readout & Toggle */}
        <button
          type="button"
          className={`cap-center-btn is-lead-${stats.leadSide} ${ledgerOpen ? 'active' : ''}`}
          id="btn-captured-breakdown"
          aria-expanded={ledgerOpen}
          title="Toggle material contrast breakdown for fallen pieces"
          onClick={() => setLedgerOpen((prev) => !prev)}
        >
          <span className="cap-lead-text cap-num">{stats.leadLabel}</span>
          <span className="cap-mini-bar" aria-hidden="true">
            <span
              className="cap-mini-bar-w"
              style={{ width: `${stats.whiteShare}%` }}
            />
            <span
              className="cap-mini-bar-b"
              style={{ width: `${stats.blackShare}%` }}
            />
          </span>
          <span className="cap-toggle-cue">{ledgerOpen ? 'Hide' : 'Stats'}</span>
        </button>

        {/* Black captures shelf (fallen White marble pieces on dark volcanic slate pedestals) */}
        <div className="cap-shelf is-right" aria-label={`Black captured ${stats.blackSummary.count} pieces worth ${stats.blackSummary.points} points`}>
          <div className="cap-pedestal-row">
            {stats.byBlack.length === 0 ? (
              <span className="cap-shelf-empty">—</span>
            ) : (
              stats.byBlack.map((item) => (
                <div
                  key={item.id}
                  className={`cap-pedestal is-dark-plinth ${item.value >= 5 ? 'is-royal' : ''} ${item.ply === stats.lastCapturePly ? 'is-fresh' : ''}`}
                  title={`White ${PIECE_META[item.type].label} (${item.value} pts) — ${item.san}`}
                >
                  <span className="cap-mini-wrap">
                    <StoneMiniatureSvg type={item.type} color="w" />
                  </span>
                  <span className="cap-plinth-top" aria-hidden="true" />
                  <span className="cap-plinth-front" aria-hidden="true" />
                  <span className="cap-plinth-shadow" aria-hidden="true" />
                </div>
              ))
            )}
          </div>
          <div className="cap-shelf-meta is-right">
            <span className="cap-shelf-label">Black</span>
            <span className="cap-shelf-pts cap-num">{stats.blackSummary.points} pts</span>
          </div>
        </div>
      </div>
    </div>
  );
}
