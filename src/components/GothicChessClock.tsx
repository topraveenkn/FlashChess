import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';

export interface TimeControlConfig {
  id: string;
  label: string;
  category: 'Bullet' | 'Blitz' | 'Rapid' | 'Classical' | 'Custom';
  initialMinutes: number;
  incrementSeconds: number;
}

export const TIME_CONTROL_PRESETS: TimeControlConfig[] = [
  { id: 'bullet-1-0', label: '1 + 0', category: 'Bullet', initialMinutes: 1, incrementSeconds: 0 },
  { id: 'bullet-2-1', label: '2 + 1', category: 'Bullet', initialMinutes: 2, incrementSeconds: 1 },
  { id: 'blitz-3-0', label: '3 + 0', category: 'Blitz', initialMinutes: 3, incrementSeconds: 0 },
  { id: 'blitz-3-2', label: '3 + 2', category: 'Blitz', initialMinutes: 3, incrementSeconds: 2 },
  { id: 'blitz-5-0', label: '5 + 0', category: 'Blitz', initialMinutes: 5, incrementSeconds: 0 },
  { id: 'blitz-5-3', label: '5 + 3', category: 'Blitz', initialMinutes: 5, incrementSeconds: 3 },
  { id: 'rapid-10-0', label: '10 + 0', category: 'Rapid', initialMinutes: 10, incrementSeconds: 0 },
  { id: 'rapid-10-5', label: '10 + 5', category: 'Rapid', initialMinutes: 10, incrementSeconds: 5 },
  { id: 'rapid-15-10', label: '15 + 10', category: 'Rapid', initialMinutes: 15, incrementSeconds: 10 },
  { id: 'classical-30-0', label: '30 + 0', category: 'Classical', initialMinutes: 30, incrementSeconds: 0 },
];

const CONFIG_STORAGE_KEY = 'wizard_chess_clock_config';

function readInitialConfig(): TimeControlConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TimeControlConfig>;
      if (
        typeof parsed.initialMinutes === 'number' &&
        parsed.initialMinutes >= 1 &&
        parsed.initialMinutes <= 180 &&
        typeof parsed.incrementSeconds === 'number' &&
        parsed.incrementSeconds >= 0 &&
        parsed.incrementSeconds <= 60
      ) {
        return {
          id: parsed.id || 'custom',
          label: parsed.label || `${parsed.initialMinutes} + ${parsed.incrementSeconds}`,
          category: parsed.category || 'Custom',
          initialMinutes: parsed.initialMinutes,
          incrementSeconds: parsed.incrementSeconds,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return TIME_CONTROL_PRESETS[6]; // Default 10 + 0 Rapid
}

function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 20_000 && clamped > 0) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  const totalSec = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface GothicHourglassSvgProps {
  fraction: number; // 1 = full top bulb, 0 = empty top bulb
  active: boolean;
  lowTime: boolean;
  expired: boolean;
  side: 'w' | 'b';
}

function GothicHourglassSvg({
  fraction,
  active,
  lowTime,
  expired,
  side,
}: GothicHourglassSvgProps) {
  const clamped = Math.max(0, Math.min(1, fraction));
  const clipId = `hg-clip-${side}`;

  // Upper bulb y: 7..19 (height 12). As fraction drops, top sand lowers toward waist y=19.
  const topFillHeight = clamped * 11.5;
  const topSandY = 19 - topFillHeight;

  // Lower bulb y: 21..33 (height 12). As fraction drops, bottom sand rises from y=33.
  const bottomFillHeight = (1 - clamped) * 11.5;
  const bottomSandY = 33 - bottomFillHeight;

  const sandColor = expired
    ? '#b8323e'
    : lowTime
      ? '#ff6b57'
      : side === 'w'
        ? '#f5d76e'
        : '#e0a64b';

  const frameColor = active ? '#f5d76e' : '#b8963c';

  return (
    <svg
      className={`gclock-hourglass ${active ? 'is-running' : ''} ${lowTime ? 'is-low' : ''}`}
      viewBox="0 0 28 40"
      width="22"
      height="32"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`${clipId}-top`}>
          <path d="M7.2 7.5 L20.8 7.5 C20.8 13.4 16.4 16.8 14.5 19.2 L13.5 19.2 C11.6 16.8 7.2 13.4 7.2 7.5 Z" />
        </clipPath>
        <clipPath id={`${clipId}-bot`}>
          <path d="M13.5 20.8 L14.5 20.8 C16.4 23.2 20.8 26.6 20.8 32.5 L7.2 32.5 C7.2 26.6 11.6 23.2 13.5 20.8 Z" />
        </clipPath>
      </defs>

      {/* Ornate Gothic finial caps & side pillars */}
      <path
        d="M4 5.5 L14 2.2 L24 5.5 L22.5 7.2 L5.5 7.2 Z"
        fill={frameColor}
        opacity={active ? 1 : 0.82}
      />
      <path
        d="M5.5 32.8 L22.5 32.8 L24 34.5 L14 37.8 L4 34.5 Z"
        fill={frameColor}
        opacity={active ? 1 : 0.82}
      />
      <line x1="5.4" y1="7" x2="5.4" y2="33" stroke={frameColor} strokeWidth="1.25" opacity="0.72" />
      <line x1="22.6" y1="7" x2="22.6" y2="33" stroke={frameColor} strokeWidth="1.25" opacity="0.72" />

      {/* Glass chamber background */}
      <path
        d="M7.2 7.5 L20.8 7.5 C20.8 13.4 16.4 16.8 14.5 19.2 L14.5 20.8 C16.4 23.2 20.8 26.6 20.8 32.5 L7.2 32.5 C7.2 26.6 11.6 23.2 13.5 20.8 L13.5 19.2 C11.6 16.8 7.2 13.4 7.2 7.5 Z"
        fill="rgba(12, 16, 26, 0.72)"
        stroke={frameColor}
        strokeWidth="1.15"
      />

      {/* Upper sand */}
      {topFillHeight > 0.1 && (
        <rect
          x="6"
          y={topSandY}
          width="16"
          height={topFillHeight + 1}
          fill={sandColor}
          clipPath={`url(#${clipId}-top)`}
        />
      )}

      {/* Lower sand */}
      {bottomFillHeight > 0.1 && (
        <rect
          x="6"
          y={bottomSandY}
          width="16"
          height={bottomFillHeight + 1}
          fill={sandColor}
          clipPath={`url(#${clipId}-bot)`}
        />
      )}

      {/* Falling sand stream when active and sand remains */}
      {active && clamped > 0 && !expired && (
        <line
          className="gclock-sand-stream"
          x1="14"
          y1="19"
          x2="14"
          y2={Math.max(21, bottomSandY + 0.5)}
          stroke={sandColor}
          strokeWidth="1.25"
          strokeDasharray="2 2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

interface WizardChessClockWindow {
  wizardChess?: {
    getBoard2DSnapshot?: () => {
      currentTurn: 'w' | 'b';
      gameOver: boolean;
      moveCount: number;
      activeMotion: unknown;
    };
    declareTimeForfeit?: (loserColor: 'w' | 'b') => boolean;
  };
}

interface GothicChessClockProps {
  enabled: boolean;
  onDisable: () => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onCloseSettings: () => void;
}

export default function GothicChessClock({
  enabled,
  onDisable,
  settingsOpen,
  onToggleSettings,
  onCloseSettings,
}: GothicChessClockProps) {
  const [config, setConfig] = useState<TimeControlConfig>(() => readInitialConfig());
  const [customMin, setCustomMin] = useState<string>(() => String(readInitialConfig().initialMinutes));
  const [customInc, setCustomInc] = useState<string>(() => String(readInitialConfig().incrementSeconds));

  const initialMs = config.initialMinutes * 60_000;
  const [whiteMs, setWhiteMs] = useState<number>(initialMs);
  const [blackMs, setBlackMs] = useState<number>(initialMs);
  const [activeTurn, setActiveTurn] = useState<'w' | 'b'>('w');
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [flaggedColor, setFlaggedColor] = useState<'w' | 'b' | null>(null);

  const whiteMsRef = useRef(whiteMs);
  const blackMsRef = useRef(blackMs);
  whiteMsRef.current = whiteMs;
  blackMsRef.current = blackMs;

  // Per-move clock history stack so Undo Move restores the exact remaining times
  const clockHistoryRef = useRef<Array<{ w: number; b: number }>>([]);
  const configRef = useRef(config);
  configRef.current = config;

  const resetClocksToConfig = useCallback((cfg: TimeControlConfig) => {
    const ms = cfg.initialMinutes * 60_000;
    setWhiteMs(ms);
    setBlackMs(ms);
    whiteMsRef.current = ms;
    blackMsRef.current = ms;
    clockHistoryRef.current = [];
    setFlaggedColor(null);
    setPaused(false);
  }, []);

  // Sync with engine game events (turn, animation pause, move Fischer increment, reset, undo, checkmate)
  useEffect(() => {
    const win = window as unknown as WizardChessClockWindow;

    const syncFromEngine = () => {
      const snap = win.wizardChess?.getBoard2DSnapshot?.();
      if (snap) {
        setActiveTurn(snap.currentTurn);
        setGameOver(Boolean(snap.gameOver));
        setIsAnimating(Boolean(snap.activeMotion));
      }
    };

    syncFromEngine();

    const handleBoard2D = (e: Event) => {
      const detail = (e as CustomEvent<{
        currentTurn?: 'w' | 'b';
        gameOver?: boolean;
        activeMotion?: unknown;
      }>).detail;
      if (!detail) return;
      if (detail.currentTurn) setActiveTurn(detail.currentTurn);
      if (typeof detail.gameOver === 'boolean') setGameOver(detail.gameOver);
      setIsAnimating(Boolean(detail.activeMotion));
    };

    const handleMove = (e: Event) => {
      const detail = (e as CustomEvent<{ color?: 'w' | 'b' }>).detail;
      if (!detail?.color) return;
      // Record snapshot prior to adding increment so Undo restores cleanly
      clockHistoryRef.current.push({
        w: whiteMsRef.current,
        b: blackMsRef.current,
      });

      const incMs = configRef.current.incrementSeconds * 1000;
      if (incMs > 0) {
        if (detail.color === 'w' && whiteMsRef.current > 0) {
          const nextW = whiteMsRef.current + incMs;
          whiteMsRef.current = nextW;
          setWhiteMs(nextW);
        } else if (detail.color === 'b' && blackMsRef.current > 0) {
          const nextB = blackMsRef.current + incMs;
          blackMsRef.current = nextB;
          setBlackMs(nextB);
        }
      }
    };

    const handleReset = () => {
      resetClocksToConfig(configRef.current);
      setActiveTurn('w');
      setGameOver(false);
      setIsAnimating(false);
    };

    const handleUndo = () => {
      setFlaggedColor(null);
      setGameOver(false);
      setIsAnimating(false);
      const prev = clockHistoryRef.current.pop();
      if (prev) {
        whiteMsRef.current = prev.w;
        blackMsRef.current = prev.b;
        setWhiteMs(prev.w);
        setBlackMs(prev.b);
      } else {
        // Ensure at least a small non-zero buffer if undoing from flag fall at move 0
        if (whiteMsRef.current <= 0) {
          const full = configRef.current.initialMinutes * 60_000;
          whiteMsRef.current = full;
          setWhiteMs(full);
        }
        if (blackMsRef.current <= 0) {
          const full = configRef.current.initialMinutes * 60_000;
          blackMsRef.current = full;
          setBlackMs(full);
        }
      }
    };

    const handleCheckmate = () => {
      setGameOver(true);
    };

    window.addEventListener('wizardchess:board2d', handleBoard2D);
    window.addEventListener('wizardchess:move', handleMove);
    window.addEventListener('wizardchess:reset', handleReset);
    window.addEventListener('wizardchess:undo', handleUndo);
    window.addEventListener('wizardchess:checkmate', handleCheckmate);
    return () => {
      window.removeEventListener('wizardchess:board2d', handleBoard2D);
      window.removeEventListener('wizardchess:move', handleMove);
      window.removeEventListener('wizardchess:reset', handleReset);
      window.removeEventListener('wizardchess:undo', handleUndo);
      window.removeEventListener('wizardchess:checkmate', handleCheckmate);
    };
  }, [resetClocksToConfig]);

  // Accurate high-resolution countdown loop (pauses cleanly when clock is OFF, paused, animating, or game over)
  const shouldTick = enabled && !paused && !gameOver && !isAnimating && flaggedColor === null;

  useEffect(() => {
    if (!shouldTick) return;
    let lastTs = performance.now();

    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(250, Math.max(0, now - lastTs));
      lastTs = now;

      if (activeTurn === 'w') {
        const nextW = Math.max(0, whiteMsRef.current - delta);
        whiteMsRef.current = nextW;
        setWhiteMs(nextW);
        if (nextW <= 0) {
          setFlaggedColor('w');
          setGameOver(true);
          const win = window as unknown as WizardChessClockWindow;
          win.wizardChess?.declareTimeForfeit?.('w');
        }
      } else {
        const nextB = Math.max(0, blackMsRef.current - delta);
        blackMsRef.current = nextB;
        setBlackMs(nextB);
        if (nextB <= 0) {
          setFlaggedColor('b');
          setGameOver(true);
          const win = window as unknown as WizardChessClockWindow;
          win.wizardChess?.declareTimeForfeit?.('b');
        }
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [shouldTick, activeTurn]);

  const applyTimeControl = (nextCfg: TimeControlConfig) => {
    setConfig(nextCfg);
    setCustomMin(String(nextCfg.initialMinutes));
    setCustomInc(String(nextCfg.incrementSeconds));
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(nextCfg));
    } catch {
      // ignore storage errors
    }
    resetClocksToConfig(nextCfg);
    onCloseSettings();
  };

  const handleApplyCustom = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsedMin = Math.max(1, Math.min(180, Math.round(Number(customMin) || 10)));
    const parsedInc = Math.max(0, Math.min(60, Math.round(Number(customInc) || 0)));
    applyTimeControl({
      id: `custom-${parsedMin}-${parsedInc}`,
      label: `${parsedMin} + ${parsedInc}`,
      category: 'Custom',
      initialMinutes: parsedMin,
      incrementSeconds: parsedInc,
    });
  };

  if (!enabled) return null;

  const whiteActive = shouldTick && activeTurn === 'w';
  const blackActive = shouldTick && activeTurn === 'b';
  const whiteLow = whiteMs <= 30_000 && whiteMs > 0;
  const blackLow = blackMs <= 30_000 && blackMs > 0;
  const whiteExpired = whiteMs <= 0 || flaggedColor === 'w';
  const blackExpired = blackMs <= 0 || flaggedColor === 'b';

  return (
    <div
      id="gothic-chess-clock"
      className="gclock-bar"
      role="region"
      aria-label="Gothic Hourglass Chess Clocks"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* White Player Gothic Hourglass */}
      <div
        id="clock-white"
        className={`gclock-chamber is-white ${activeTurn === 'w' && !gameOver ? 'is-turn' : ''} ${whiteActive ? 'is-active' : ''} ${whiteLow ? 'is-low' : ''} ${whiteExpired ? 'is-expired' : ''}`}
      >
        <GothicHourglassSvg
          fraction={Math.min(1, whiteMs / Math.max(1, initialMs))}
          active={whiteActive}
          lowTime={whiteLow}
          expired={whiteExpired}
          side="w"
        />
        <div className="gclock-readout">
          <div className="gclock-side-row">
            <span className="gclock-side-label">White</span>
            {whiteExpired && <span className="gclock-flag-text">Time Up</span>}
            {!whiteExpired && whiteLow && <span className="gclock-low-text">Low</span>}
          </div>
          <div className="gclock-digits">{formatClockMs(whiteMs)}</div>
        </div>
      </div>

      {/* Center Gothic Control Arch */}
      <div className="gclock-center-controls">
        <button
          type="button"
          id="btn-clock-settings"
          className={`gclock-ctrl-btn ${settingsOpen ? 'active' : ''}`}
          onClick={onToggleSettings}
          title="Customize time control presets and increment"
        >
          {config.label}
        </button>
        <button
          type="button"
          id="btn-clock-pause"
          className={`gclock-ctrl-btn ${paused ? 'active' : ''}`}
          disabled={gameOver}
          onClick={() => setPaused((prev) => !prev)}
          title={paused ? 'Resume chess clock' : 'Pause chess clock'}
        >
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>

      {/* Black Player Gothic Hourglass */}
      <div
        id="clock-black"
        className={`gclock-chamber is-black ${activeTurn === 'b' && !gameOver ? 'is-turn' : ''} ${blackActive ? 'is-active' : ''} ${blackLow ? 'is-low' : ''} ${blackExpired ? 'is-expired' : ''}`}
      >
        <div className="gclock-readout align-right">
          <div className="gclock-side-row">
            {blackExpired && <span className="gclock-flag-text">Time Up</span>}
            {!blackExpired && blackLow && <span className="gclock-low-text">Low</span>}
            <span className="gclock-side-label">Black</span>
          </div>
          <div className="gclock-digits">{formatClockMs(blackMs)}</div>
        </div>
        <GothicHourglassSvg
          fraction={Math.min(1, blackMs / Math.max(1, initialMs))}
          active={blackActive}
          lowTime={blackLow}
          expired={blackExpired}
          side="b"
        />
      </div>

      {/* Customizable Time Control Popover */}
      {settingsOpen && (
        <div
          id="clock-settings-popover"
          className="gclock-popover"
          role="dialog"
          aria-label="Time Control Settings"
        >
          <div className="gclock-pop-header">
            <div>
              <h3 className="gclock-pop-title">Time Controls</h3>
              <p className="gclock-pop-sub">Minutes + Fischer increment (sec)</p>
            </div>
            <button
              type="button"
              className="gclock-pop-close"
              onClick={onCloseSettings}
              aria-label="Close Time Controls"
            >
              Close
            </button>
          </div>

          <div className="gclock-presets-grid">
            {TIME_CONTROL_PRESETS.map((preset) => {
              const isSelected =
                config.initialMinutes === preset.initialMinutes &&
                config.incrementSeconds === preset.incrementSeconds;
              return (
                <button
                  key={preset.id}
                  type="button"
                  id={`clock-preset-${preset.id}`}
                  className={`gclock-preset-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => applyTimeControl(preset)}
                >
                  <span className="gclock-preset-time">{preset.label}</span>
                  <span className="gclock-preset-cat">{preset.category}</span>
                </button>
              );
            })}
          </div>

          <form className="gclock-custom-form" onSubmit={handleApplyCustom}>
            <div className="gclock-custom-fields">
              <label className="gclock-input-group">
                <span>Minutes</span>
                <input
                  id="input-clock-minutes"
                  type="number"
                  min={1}
                  max={180}
                  value={customMin}
                  onChange={(e) => setCustomMin(e.target.value)}
                />
              </label>
              <label className="gclock-input-group">
                <span>Increment (s)</span>
                <input
                  id="input-clock-increment"
                  type="number"
                  min={0}
                  max={60}
                  value={customInc}
                  onChange={(e) => setCustomInc(e.target.value)}
                />
              </label>
            </div>
            <button type="submit" id="btn-clock-apply-custom" className="gclock-apply-btn">
              Apply &amp; Reset Clocks
            </button>
          </form>

          <div className="gclock-pop-footer">
            <button
              type="button"
              id="btn-clock-reset"
              className="gclock-footer-btn"
              onClick={() => {
                resetClocksToConfig(config);
                onCloseSettings();
              }}
            >
              Reset Clocks
            </button>
            <button
              type="button"
              id="btn-clock-turn-off"
              className="gclock-footer-btn danger"
              onClick={() => {
                onCloseSettings();
                onDisable();
              }}
            >
              Turn Off Clock
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
