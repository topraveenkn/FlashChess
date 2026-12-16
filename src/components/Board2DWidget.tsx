import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type PieceType = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
export type PieceColor = 'w' | 'b';

export interface Board2DCell {
  type: PieceType;
  color: PieceColor;
}

export interface Board2DActiveMotion {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  r: number;
  c: number;
  color: PieceColor;
  type: PieceType;
  isCapture: boolean;
  shattered: boolean;
  isCastling: boolean;
  castleRookFromC: number;
  castleRookToC: number;
  rookR: number;
  rookC: number;
}

export interface Board2DSnapshot {
  cells: (Board2DCell | null)[][];
  currentTurn: PieceColor;
  playerColor: PieceColor;
  selectedSquare: { r: number; c: number } | null;
  validMoves: { r: number; c: number; capture?: boolean; castle?: boolean }[];
  lastMove: {
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    color: PieceColor;
    capture: boolean;
    san: string;
  } | null;
  inCheckKing: { r: number; c: number; color: PieceColor } | null;
  activeHint?: {
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    san: string;
    isCapture: boolean;
    runicGlyph: string;
  } | null;
  gameOver: boolean;
  moveCount: number;
  activeMotion: Board2DActiveMotion | null;
}

interface WizardChess2DWindow {
  wizardChess?: {
    getBoard2DSnapshot?: () => Board2DSnapshot;
    subscribeBoard2DFrame?: (
      listener: (motion: Board2DActiveMotion | null) => void
    ) => () => void;
    handleBoard2DSquareClick?: (r: number, c: number) => boolean;
  };
}

interface Board2DWidgetProps {
  open: boolean;
  onClose: () => void;
}

const POS_STORAGE_KEY = 'wizard_chess_2d_board_pos';
const SIZE_STORAGE_KEY = 'wizard_chess_2d_board_size';

function createInitialCells(): (Board2DCell | null)[][] {
  const backRow: PieceType[] = [
    'rook',
    'knight',
    'bishop',
    'queen',
    'king',
    'bishop',
    'knight',
    'rook',
  ];
  const cells: (Board2DCell | null)[][] = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  for (let c = 0; c < 8; c++) {
    cells[0][c] = { type: backRow[c], color: 'b' };
    cells[1][c] = { type: 'pawn', color: 'b' };
    cells[6][c] = { type: 'pawn', color: 'w' };
    cells[7][c] = { type: backRow[c], color: 'w' };
  }
  return cells;
}

function createDefaultSnapshot(): Board2DSnapshot {
  return {
    cells: createInitialCells(),
    currentTurn: 'w',
    playerColor: 'w',
    selectedSquare: null,
    validMoves: [],
    lastMove: null,
    inCheckKing: null,
    gameOver: false,
    moveCount: 0,
    activeMotion: null,
  };
}

/**
 * Classic Staunton 2D chess piece SVG glyphs matching traditional tournament diagrams
 * (white pieces with dark outlines, solid black pieces with crisp light outlines/accents).
 */
function StauntonPieceSvg({ type, color }: { type: PieceType; color: PieceColor }) {
  const isWhite = color === 'w';
  const fill = isWhite ? '#ffffff' : '#111114';
  const stroke = isWhite ? '#111114' : '#111114';
  const detailStroke = isWhite ? '#111114' : '#f4f0e8';

  return (
    <svg
      className={`b2d-piece-svg ${isWhite ? 'is-white' : 'is-black'}`}
      viewBox="0 0 45 45"
      aria-hidden="true"
    >
      {type === 'pawn' && (
        <path
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
          fill={fill}
          stroke={isWhite ? stroke : '#f4f0e8'}
          strokeWidth={isWhite ? '1.6' : '1.35'}
          strokeLinecap="round"
        />
      )}

      {type === 'rook' && (
        <g
          fill={fill}
          stroke={isWhite ? stroke : '#f4f0e8'}
          strokeWidth={isWhite ? '1.5' : '1.25'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path d="M12 35.5h21" fill="none" stroke={detailStroke} strokeWidth="1.15" />
          <path d="M13 31.5h19" fill="none" stroke={detailStroke} strokeWidth="1.15" />
          <path d="M14 29.5h17" fill="none" stroke={detailStroke} strokeWidth="1.15" />
          <path d="M14 16.5h17" fill="none" stroke={detailStroke} strokeWidth="1.15" />
          <path d="M11 14h23" fill="none" stroke={detailStroke} strokeWidth="1.15" />
        </g>
      )}

      {type === 'knight' && (
        <g
          fill={fill}
          stroke={isWhite ? stroke : '#f4f0e8'}
          strokeWidth={isWhite ? '1.5' : '1.25'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle
            cx="9.5"
            cy="25.5"
            r="0.7"
            fill={detailStroke}
            stroke={detailStroke}
            strokeWidth="0.6"
          />
          <ellipse
            cx="15"
            cy="15.5"
            rx="0.7"
            ry="1.5"
            transform="rotate(30 15 15.5)"
            fill={detailStroke}
            stroke={detailStroke}
            strokeWidth="0.6"
          />
          {!isWhite && (
            <path
              d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z"
              fill="#f4f0e8"
              stroke="none"
              opacity="0.22"
            />
          )}
        </g>
      )}

      {type === 'bishop' && (
        <g
          fill={fill}
          stroke={isWhite ? stroke : '#f4f0e8'}
          strokeWidth={isWhite ? '1.5' : '1.25'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path
            d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.35"
          />
        </g>
      )}

      {type === 'queen' && (
        <g
          fill={fill}
          stroke={isWhite ? stroke : '#f4f0e8'}
          strokeWidth={isWhite ? '1.45' : '1.2'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="14" cy="9" r="2.2" />
          <circle cx="22.5" cy="8" r="2.2" />
          <circle cx="31" cy="9" r="2.2" />
          <circle cx="39" cy="12" r="2.2" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path
            d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </g>
      )}

      {type === 'king' && (
        <g
          fill={fill}
          stroke={isWhite ? stroke : '#f4f0e8'}
          strokeWidth={isWhite ? '1.5' : '1.25'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={isWhite ? stroke : '#f4f0e8'} strokeWidth="1.75" />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path
            d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </g>
      )}
    </svg>
  );
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export default function Board2DWidget({ open, onClose }: Board2DWidgetProps) {
  const [snapshot, setSnapshot] = useState<Board2DSnapshot>(() => {
    const win = window as unknown as WizardChess2DWindow;
    return win.wizardChess?.getBoard2DSnapshot?.() || createDefaultSnapshot();
  });

  const [flipped, setFlipped] = useState(false);
  const [compact, setCompact] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIZE_STORAGE_KEY) === 'compact';
    } catch {
      return false;
    }
  });
  const [shatteredDuringMove, setShatteredDuringMove] = useState(false);

  const widgetRef = useRef<HTMLElement | null>(null);
  const movingPieceRef = useRef<HTMLDivElement | null>(null);
  const movingRookRef = useRef<HTMLDivElement | null>(null);
  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const fallbackWidth = 316;
    const fallbackHeight = 358;
    const defaultX =
      typeof window !== 'undefined' ? Math.max(12, window.innerWidth - fallbackWidth - 20) : 20;
    const defaultY =
      typeof window !== 'undefined' ? Math.max(72, window.innerHeight - fallbackHeight - 68) : 84;
    try {
      const raw = localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { x: defaultX, y: defaultY };
  });

  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const clampPosition = useCallback((x: number, y: number) => {
    const el = widgetRef.current;
    const w = el ? el.offsetWidth : compact ? 256 : 316;
    const h = el ? el.offsetHeight : compact ? 298 : 358;
    const pad = 8;
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(pad, window.innerHeight - h - pad);
    return {
      x: Math.min(maxX, Math.max(pad, Math.round(x))),
      y: Math.min(maxY, Math.max(pad, Math.round(y))),
    };
  }, [compact]);

  // Re-clamp widget into viewport on open, resize, or size toggle
  useLayoutEffect(() => {
    if (!open) return;
    setPos((prev) => clampPosition(prev.x, prev.y));
  }, [open, compact, clampPosition]);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPosition]);

  // Helper to map floating board (r, c) into overlay CSS translate3d percentages (0..700%)
  const applyOverlayTransform = useCallback(
    (el: HTMLDivElement | null, boardR: number, boardC: number, isFlipped: boolean) => {
      if (!el) return;
      const dispC = isFlipped ? 7 - boardC : boardC;
      const dispR = isFlipped ? 7 - boardR : boardR;
      el.style.transform = `translate3d(${dispC * 100}%, ${dispR * 100}%, 0)`;
    },
    []
  );

  const prevPlayerColorRef = useRef<PieceColor>('w');

  // Subscribe to discrete board updates and real-time 60fps 3D piece motion frames
  useEffect(() => {
    const win = window as unknown as WizardChess2DWindow;
    let unsubFrame: (() => void) | undefined;

    const attachFrameSub = () => {
      if (unsubFrame) return;
      if (win.wizardChess?.subscribeBoard2DFrame) {
        unsubFrame = win.wizardChess.subscribeBoard2DFrame((motion) => {
          if (!motion) return;
          applyOverlayTransform(movingPieceRef.current, motion.r, motion.c, flippedRef.current);
          if (motion.isCastling && motion.rookR >= 0 && motion.rookC >= 0) {
            applyOverlayTransform(
              movingRookRef.current,
              motion.rookR,
              motion.rookC,
              flippedRef.current
            );
          }
          if (motion.shattered) {
            setShatteredDuringMove((prev) => (prev ? prev : true));
          }
        });
      }
    };

    const applySnap = (snap: Board2DSnapshot | undefined) => {
      if (!snap) return;
      setSnapshot(snap);
      setShatteredDuringMove(Boolean(snap.activeMotion?.shattered));
      if (snap.playerColor !== prevPlayerColorRef.current) {
        prevPlayerColorRef.current = snap.playerColor;
        setFlipped(snap.playerColor === 'b');
      }
      attachFrameSub();
    };

    const syncInitial = () => {
      attachFrameSub();
      applySnap(win.wizardChess?.getBoard2DSnapshot?.());
    };

    syncInitial();
    const rafId = window.requestAnimationFrame(syncInitial);
    const retryTimer = window.setTimeout(syncInitial, 200);

    const handleBoard2DEvent = (e: Event) => {
      const custom = e as CustomEvent<Board2DSnapshot>;
      applySnap(custom.detail);
    };

    window.addEventListener('wizardchess:board2d', handleBoard2DEvent);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(retryTimer);
      window.removeEventListener('wizardchess:board2d', handleBoard2DEvent);
      if (unsubFrame) unsubFrame();
    };
  }, [applyOverlayTransform]);

  // Keep overlay element positioned right on initial activeMotion mount or flip toggle
  useLayoutEffect(() => {
    const motion = snapshot.activeMotion;
    if (!motion) return;
    applyOverlayTransform(movingPieceRef.current, motion.r, motion.c, flipped);
    if (motion.isCastling && motion.rookR >= 0 && motion.rookC >= 0) {
      applyOverlayTransform(movingRookRef.current, motion.rookR, motion.rookC, flipped);
    }
  }, [snapshot.activeMotion, flipped, applyOverlayTransform]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    setIsDragging(true);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const next = clampPosition(ds.origX + (e.clientX - ds.startX), ds.origY + (e.clientY - ds.startY));
    setPos(next);
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    const finalPos = clampPosition(
      ds.origX + (e.clientX - ds.startX),
      ds.origY + (e.clientY - ds.startY)
    );
    setPos(finalPos);
    setIsDragging(false);
    dragStateRef.current = null;
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(finalPos));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleSize = () => {
    setCompact((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIZE_STORAGE_KEY, next ? 'compact' : 'standard');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSquareClick = (r: number, c: number) => {
    const win = window as unknown as WizardChess2DWindow;
    win.wizardChess?.handleBoard2DSquareClick?.(r, c);
  };

  const displayFiles = flipped ? [...FILES].reverse() : FILES;
  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;

  const activeMotion = snapshot.activeMotion;
  const statusSummary = snapshot.lastMove
    ? `${Math.ceil(snapshot.moveCount / 2)}${snapshot.lastMove.color === 'w' ? '.' : '...'} ${snapshot.lastMove.san}`
    : snapshot.currentTurn === 'w'
      ? 'White to move'
      : 'Black to move';

  return (
    <aside
      ref={widgetRef}
      id="board-2d-widget"
      className={`board-2d-widget ${open ? 'open' : ''} ${compact ? 'is-compact' : ''} ${isDragging ? 'is-dragging' : ''}`}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
      }}
      aria-label="2D Live Chessboard"
      aria-hidden={!open}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        className="b2d-header"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        title="Drag to move 2D board anywhere on screen"
      >
        <div className="b2d-drag-title">
          <span className="b2d-grip" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="b2d-title">2D Board</span>
          <span className="b2d-sep" aria-hidden="true">
            ·
          </span>
          <span className="b2d-status">{statusSummary}</span>
        </div>

        <div className="b2d-actions">
          <button
            type="button"
            className={`b2d-icon-btn ${flipped ? 'active' : ''}`}
            id="btn-board-2d-flip"
            onClick={() => setFlipped((prev) => !prev)}
            title="Flip 2D board orientation"
          >
            Flip
          </button>
          <button
            type="button"
            className="b2d-icon-btn"
            id="btn-board-2d-size"
            onClick={handleToggleSize}
            title={compact ? 'Expand 2D board' : 'Shrink 2D board'}
          >
            {compact ? 'Larger' : 'Smaller'}
          </button>
          <button
            type="button"
            className="b2d-icon-btn"
            id="btn-board-2d-close"
            onClick={onClose}
            aria-label="Close 2D Board"
          >
            Close
          </button>
        </div>
      </div>

      <div className="b2d-board-shell">
        <div className="b2d-coords-row b2d-coords-top" aria-hidden="true">
          <span className="b2d-corner" />
          {displayFiles.map((f) => (
            <span key={`top-${f}`} className="b2d-coord-label">
              {f}
            </span>
          ))}
          <span className="b2d-corner" />
        </div>

        <div className="b2d-middle-band">
          <div className="b2d-coords-col" aria-hidden="true">
            {displayRanks.map((rk) => (
              <span key={`left-${rk}`} className="b2d-coord-label">
                {rk}
              </span>
            ))}
          </div>

          <div className="b2d-grid-wrap">
            <div className="b2d-grid" role="grid" aria-label="2D chess squares">
              {Array.from({ length: 64 }).map((_, idx) => {
                const dispR = Math.floor(idx / 8);
                const dispC = idx % 8;
                const r = flipped ? 7 - dispR : dispR;
                const c = flipped ? 7 - dispC : dispC;
                const isLight = (r + c) % 2 === 0;
                const piece = snapshot.cells[r]?.[c] || null;

                const isMovingOrigin =
                  activeMotion !== null &&
                  activeMotion.fromR === r &&
                  activeMotion.fromC === c;
                const isCastlingRookOrigin =
                  activeMotion !== null &&
                  activeMotion.isCastling &&
                  activeMotion.fromR === r &&
                  activeMotion.castleRookFromC === c;
                const isShatteredVictim =
                  activeMotion !== null &&
                  activeMotion.isCapture &&
                  (activeMotion.shattered || shatteredDuringMove) &&
                  activeMotion.toR === r &&
                  activeMotion.toC === c;

                const isLastFrom =
                  snapshot.lastMove !== null &&
                  snapshot.lastMove.fromR === r &&
                  snapshot.lastMove.fromC === c;
                const isLastTo =
                  snapshot.lastMove !== null &&
                  snapshot.lastMove.toR === r &&
                  snapshot.lastMove.toC === c;
                const isSelected =
                  snapshot.selectedSquare !== null &&
                  snapshot.selectedSquare.r === r &&
                  snapshot.selectedSquare.c === c;
                const legalTarget = snapshot.validMoves.find((m) => m.r === r && m.c === c);
                const isCheckSquare =
                  snapshot.inCheckKing !== null &&
                  snapshot.inCheckKing.r === r &&
                  snapshot.inCheckKing.c === c;
                const isHintFrom =
                  Boolean(snapshot.activeHint) &&
                  snapshot.activeHint?.fromR === r &&
                  snapshot.activeHint?.fromC === c;
                const isHintTo =
                  Boolean(snapshot.activeHint) &&
                  snapshot.activeHint?.toR === r &&
                  snapshot.activeHint?.toC === c;

                const sqName = `${FILES[c]}${RANKS[r]}`;
                const hideStaticPiece =
                  isMovingOrigin || isCastlingRookOrigin || isShatteredVictim;

                return (
                  <button
                    key={sqName}
                    type="button"
                    className={[
                      'b2d-sq',
                      isLight ? 'light' : 'dark',
                      isLastFrom ? 'last-from' : '',
                      isLastTo ? 'last-to' : '',
                      isSelected ? 'selected' : '',
                      isCheckSquare ? 'in-check' : '',
                      isHintFrom ? 'is-hint-from' : '',
                      isHintTo ? 'is-hint-to' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={
                      piece
                        ? `${sqName} ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}`
                        : sqName
                    }
                  >
                    {piece && !hideStaticPiece && (
                      <span className="b2d-static-piece">
                        <StauntonPieceSvg type={piece.type} color={piece.color} />
                      </span>
                    )}
                    {isShatteredVictim && (
                      <span className="b2d-capture-burst" aria-hidden="true" />
                    )}
                    {legalTarget && (
                      <span
                        className={`b2d-legal-mark ${legalTarget.capture ? 'is-capture' : ''}`}
                        aria-hidden="true"
                      />
                    )}
                    {isHintFrom && (
                      <span className="b2d-rune-sigil b2d-rune-from" aria-hidden="true">
                        <span className="b2d-rune-glyph">{snapshot.activeHint?.runicGlyph || 'ᚱ'}</span>
                      </span>
                    )}
                    {isHintTo && (
                      <span
                        className={`b2d-rune-sigil b2d-rune-to ${snapshot.activeHint?.isCapture ? 'is-capture' : ''}`}
                        aria-hidden="true"
                      >
                        <span className="b2d-rune-cross" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeMotion && (
              <div className="b2d-motion-layer" aria-hidden="true">
                {activeMotion.isCastling && (
                  <div ref={movingRookRef} className="b2d-moving-piece">
                    <StauntonPieceSvg type="rook" color={activeMotion.color} />
                  </div>
                )}
                <div ref={movingPieceRef} className="b2d-moving-piece is-primary">
                  <StauntonPieceSvg type={activeMotion.type} color={activeMotion.color} />
                </div>
              </div>
            )}
          </div>

          <div className="b2d-coords-col" aria-hidden="true">
            {displayRanks.map((rk) => (
              <span key={`right-${rk}`} className="b2d-coord-label">
                {rk}
              </span>
            ))}
          </div>
        </div>

        <div className="b2d-coords-row b2d-coords-bottom" aria-hidden="true">
          <span className="b2d-corner" />
          {displayFiles.map((f) => (
            <span key={`bot-${f}`} className="b2d-coord-label">
              {f}
            </span>
          ))}
          <span className="b2d-corner" />
        </div>
      </div>
    </aside>
  );
}
