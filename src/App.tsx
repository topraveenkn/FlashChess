import { useEffect, useRef, useState } from 'react';
import { initWizardChess } from './wizardChessEngine.js';
import MusicStudioPanel from './components/MusicStudioPanel';
import MoveHistoryPanel from './components/MoveHistoryPanel';
import BoardThemePanel, {
  BOARD_THEME_OPTIONS,
  BoardThemeId,
  readInitialBoardThemeId,
} from './components/BoardThemePanel';
import LightingPresetPanel, {
  LIGHTING_PRESET_OPTIONS,
  LightingPresetId,
  readInitialLightingPresetId,
} from './components/LightingPresetPanel';
import Board2DWidget from './components/Board2DWidget';
import GothicChessClock from './components/GothicChessClock';
import GothicHintCard from './components/GothicHintCard';
import AIDifficultyPanel, {
  AI_DIFFICULTY_OPTIONS,
  AIDifficultyId,
  readInitialAIDifficultyId,
} from './components/AIDifficultyPanel';
import type { GothicHintData } from './graphics/gothicRuneVisuals';
import { stoneAudioEngine } from './audio/stoneAudioEngine';
import CapturedPiecesTray from './components/CapturedPiecesTray';

const BOARD_2D_OPEN_STORAGE_KEY = 'wizard_chess_2d_board_open';
const CHESS_CLOCK_ENABLED_STORAGE_KEY = 'wizard_chess_clock_enabled';
const COMPACT_MAX_WIDTH = 1024;
const COMPACT_MAX_HEIGHT = 560;
const isCompactViewport = () =>
  typeof window !== 'undefined' &&
  (window.innerWidth <= COMPACT_MAX_WIDTH || window.innerHeight <= COMPACT_MAX_HEIGHT);

export default function App() {
  const initializedRef = useRef(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [musicStudioOpen, setMusicStudioOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [moveHistoryOpen, setMoveHistoryOpen] = useState(() => !isCompactViewport());
  const [moveCount, setMoveCount] = useState(0);
  const [boardThemeOpen, setBoardThemeOpen] = useState(false);
  const [activeBoardTheme, setActiveBoardTheme] = useState<BoardThemeId>(() =>
    readInitialBoardThemeId()
  );
  const [lightingPanelOpen, setLightingPanelOpen] = useState(false);
  const [activeLightingPreset, setActiveLightingPreset] = useState<LightingPresetId>(() =>
    readInitialLightingPresetId()
  );
  const [board2DOpen, setBoard2DOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(BOARD_2D_OPEN_STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // ignore storage errors
    }
    return !isCompactViewport();
  });
  const [clockEnabled, setClockEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CHESS_CLOCK_ENABLED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [clockSettingsOpen, setClockSettingsOpen] = useState(false);
  const [aiDifficultyOpen, setAiDifficultyOpen] = useState(false);
  const [activeAIDifficulty, setActiveAIDifficulty] = useState<AIDifficultyId>(() =>
    readInitialAIDifficultyId()
  );
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => stoneAudioEngine.isEnabled());
  const [activeHint, setActiveHint] = useState<GothicHintData | null>(null);

  const handleToggleHint = () => {
    setMobileSheetOpen(false);
    const win = window as unknown as {
      wizardChess?: {
        toggleGothicHint?: () => GothicHintData | null;
      };
    };
    win.wizardChess?.toggleGothicHint?.();
  };

  const handleExecuteHint = () => {
    const win = window as unknown as {
      wizardChess?: {
        executeHintMove?: () => boolean;
      };
    };
    win.wizardChess?.executeHintMove?.();
  };

  const handleDismissHint = () => {
    const win = window as unknown as {
      wizardChess?: {
        clearGothicHint?: () => void;
      };
    };
    win.wizardChess?.clearGothicHint?.();
  };

  const handleToggleSfx = () => {
    setSfxEnabled((prev) => {
      const next = !prev;
      stoneAudioEngine.setEnabled(next);
      if (next) {
        stoneAudioEngine.playStoneSelect(0);
      }
      return next;
    });
  };

  const handleSetClockEnabled = (next: boolean | ((prev: boolean) => boolean)) => {
    setClockEnabled((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      if (!resolved) {
        setClockSettingsOpen(false);
      }
      try {
        localStorage.setItem(CHESS_CLOCK_ENABLED_STORAGE_KEY, String(resolved));
      } catch {
        // ignore storage errors
      }
      return resolved;
    });
  };

  const handleSetBoard2DOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setBoard2DOpen((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        localStorage.setItem(BOARD_2D_OPEN_STORAGE_KEY, String(resolved));
      } catch {
        // ignore storage errors
      }
      return resolved;
    });
  };

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    initWizardChess();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSheetOpen(false);
        setMusicStudioOpen(false);
        setMoveHistoryOpen(false);
        setBoardThemeOpen(false);
        setLightingPanelOpen(false);
        setClockSettingsOpen(false);
        setAiDifficultyOpen(false);
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
        const win = window as unknown as { wizardChess?: { undoMove?: () => boolean } };
        if (win.wizardChess?.undoMove?.()) {
          e.preventDefault();
        }
      } else if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
        e.preventDefault();
        handleToggleHint();
      }
    };
    const handleResize = () => {
      if (!isCompactViewport()) {
        setMobileSheetOpen(false);
      }
    };
    const handleHintEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ hint?: GothicHintData | null }>).detail;
      setActiveHint(detail?.hint || null);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    window.addEventListener('wizardchess:hint', handleHintEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('wizardchess:hint', handleHintEvent);
    };
  }, []);

  const handleUndoMove = () => {
    setMobileSheetOpen(false);
    const win = window as unknown as { wizardChess?: { undoMove?: () => boolean } };
    win.wizardChess?.undoMove?.();
  };

  const handleRestoreUI = () => {
    const win = window as unknown as { wizardChess?: { toggleUI?: (force?: boolean) => void } };
    if (win.wizardChess?.toggleUI) {
      win.wizardChess.toggleUI(false);
    } else {
      document.body.classList.remove('cinematic-ui-hidden');
      const btnHide = document.getElementById('btn-hide-ui');
      if (btnHide) btnHide.textContent = 'Hide UI [H]';
    }
  };

  return (
    <>
      <div id="loading-overlay">
        <div className="loader-title">Wizard Chess</div>
        <div className="loader-bar-wrap">
          <div className="loader-bar" id="loader-bar"></div>
        </div>
        <div id="loader-text">Summoning Sanctum Architecture &amp; Sculpted Pieces...</div>
      </div>

      <div id="canvas-container"></div>

      <button
        type="button"
        className="hud-btn mobile-only-restore-ui"
        id="btn-mobile-show-ui"
        onClick={handleRestoreUI}
        title="Show HUD Controls"
      >
        Show UI
      </button>

      <div id="hud-top">
        <div className="hud-group" id="hud-left">
          <div className="brand-pill">
            <span className="brand-title">Wizard Chess</span>
          </div>
          <div className="status-pill" id="status-pill">
            <span className="turn-dot" id="turn-dot"></span>
            <span id="turn-text">White to Move</span>
            <span className="mode-badge" id="mode-badge">Playing as White</span>
          </div>
        </div>

        <GothicChessClock
          enabled={clockEnabled}
          onDisable={() => handleSetClockEnabled(false)}
          settingsOpen={clockSettingsOpen}
          onToggleSettings={() => {
            setBoardThemeOpen(false);
            setLightingPanelOpen(false);
            setMusicStudioOpen(false);
            setAiDifficultyOpen(false);
            setClockSettingsOpen((prev) => !prev);
          }}
          onCloseSettings={() => setClockSettingsOpen(false)}
        />

        <GothicHintCard
          hint={activeHint}
          onExecute={handleExecuteHint}
          onDismiss={handleDismissHint}
        />

        <button
          type="button"
          className={`hud-btn mobile-controls-trigger ${mobileSheetOpen ? 'active' : ''}`}
          id="btn-mobile-controls"
          aria-expanded={mobileSheetOpen}
          aria-controls="hud-right"
          onClick={() => setMobileSheetOpen((prev) => !prev)}
        >
          {mobileSheetOpen ? 'Close' : 'Controls'}
        </button>

        <div
          className={`mobile-sheet-backdrop ${mobileSheetOpen ? 'open' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setMobileSheetOpen(false);
          }}
          aria-hidden="true"
        ></div>

        <div
          className={`hud-group ${mobileSheetOpen ? 'mobile-sheet-open' : ''}`}
          id="hud-right"
        >
          <div
            className="mobile-sheet-handle-wrap"
            onClick={(e) => {
              e.stopPropagation();
              setMobileSheetOpen(false);
            }}
            aria-hidden="true"
          >
            <div className="mobile-sheet-handle"></div>
          </div>

          <div className="mobile-sheet-header">
            <span className="mobile-sheet-title">Controls</span>
            <button
              type="button"
              className="mobile-sheet-close"
              id="btn-mobile-sheet-close"
              onClick={(e) => {
                e.stopPropagation();
                setMobileSheetOpen(false);
              }}
              aria-label="Close Controls"
            >
              Close ✕
            </button>
          </div>

          <div className="mobile-sheet-section-label">Game Actions</div>

          <button
            className="hud-btn"
            id="btn-side-toggle"
            title="Switch between Playing as White and Playing as Black"
            onClick={() => setMobileSheetOpen(false)}
          >
            Play as Black
          </button>
          <button
            type="button"
            className="hud-btn"
            id="btn-undo-move"
            disabled={moveCount === 0}
            title="Roll back the last move on the 3D board, 2D board, and move history (Ctrl+Z)"
            onClick={handleUndoMove}
          >
            Undo Move
          </button>
          <button
            type="button"
            className={`hud-btn hud-btn-hint ${activeHint ? 'active' : ''}`}
            id="btn-gothic-hint"
            aria-pressed={Boolean(activeHint)}
            title="Consult the Sanctum Oracle for the best legal move with glowing runes (Shortcut: T)"
            onClick={handleToggleHint}
          >
            <svg
              className="hud-hint-icon"
              viewBox="0 0 16 16"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M8 4.2v7.6M5.2 6.5l5.6 3M5.2 9.5l5.6-3" />
            </svg>
            <span>{activeHint ? 'Hint: On' : 'Gothic Hint'}</span>
          </button>
          <button
            className="hud-btn"
            id="btn-ai-move"
            title="Let the AI make the next move immediately"
            onClick={() => setMobileSheetOpen(false)}
          >
            AI Move
          </button>
          <button
            type="button"
            className={`hud-btn hud-btn-ai-diff ${aiDifficultyOpen ? 'active' : ''}`}
            id="btn-ai-difficulty"
            title="Select AI difficulty tier (Novice Acolyte, Knight Templar, Grandmaster Archon)"
            onClick={() => {
              setMobileSheetOpen(false);
              setBoardThemeOpen(false);
              setLightingPanelOpen(false);
              setMusicStudioOpen(false);
              setClockSettingsOpen(false);
              setAiDifficultyOpen((prev) => !prev);
            }}
          >
            {(() => {
              const tier =
                AI_DIFFICULTY_OPTIONS.find((item) => item.id === activeAIDifficulty) ||
                AI_DIFFICULTY_OPTIONS[1];
              return (
                <>
                  <span
                    className="hud-ai-diff-sigil"
                    style={{ color: tier.accentColor }}
                    aria-hidden="true"
                  >
                    {tier.sigil}
                  </span>
                  <span>AI: {tier.shortName}</span>
                </>
              );
            })()}
          </button>
          <button
            className="hud-btn"
            id="btn-reset"
            title="Start a fresh game on the altar"
            onClick={() => setMobileSheetOpen(false)}
          >
            New Game
          </button>

          <div className="hud-divider" aria-hidden="true"></div>
          <div className="mobile-sheet-section-label">
            <span>Camera Views</span>
            <span className="mobile-sheet-section-sub">Tap active view to flip</span>
          </div>

          <button
            className="hud-btn active"
            id="btn-cam-player"
            title="Player Camera (Click again to flip White / Black view)"
          >
            Player Cam
          </button>
          <button
            className="hud-btn"
            id="btn-cam-top"
            title="Overhead Board View (Click again to flip White / Black orientation)"
          >
            Overhead
          </button>
          <button
            className="hud-btn"
            id="btn-cam-side"
            title="Side Profile View (Click again to switch East / West side)"
          >
            Side
          </button>
          <button
            className="hud-btn"
            id="btn-cam-wide"
            title="Wide Cathedral View (Click again to switch North Rose / South Narthex)"
          >
            Cathedral
          </button>

          <div className="hud-divider" aria-hidden="true"></div>
          <div className="mobile-sheet-section-label">Audio &amp; Display</div>

          <button
            type="button"
            className={`hud-btn hud-btn-theme ${boardThemeOpen ? 'active' : ''}`}
            id="btn-board-theme"
            title="Customize marble board material (Gothic Obsidian, Aged Alabaster, Bloodstone)"
            onClick={() => {
              setMobileSheetOpen(false);
              setMusicStudioOpen(false);
              setLightingPanelOpen(false);
              setAiDifficultyOpen(false);
              setBoardThemeOpen((prev) => !prev);
            }}
          >
            <span className="hud-theme-chip" aria-hidden="true">
              <span
                style={{
                  backgroundColor: (
                    BOARD_THEME_OPTIONS.find((t) => t.id === activeBoardTheme) ||
                    BOARD_THEME_OPTIONS[0]
                  ).lightPreview,
                }}
              />
              <span
                style={{
                  backgroundColor: (
                    BOARD_THEME_OPTIONS.find((t) => t.id === activeBoardTheme) ||
                    BOARD_THEME_OPTIONS[0]
                  ).darkPreview,
                }}
              />
            </span>
            <span>Board Theme</span>
          </button>

          <button
            type="button"
            className={`hud-btn hud-btn-lighting ${lightingPanelOpen ? 'active' : ''}`}
            id="btn-lighting"
            title="Switch cathedral lighting presets (Midnight Crypt, Golden Hour, Altar Candlelight)"
            onClick={() => {
              setMobileSheetOpen(false);
              setMusicStudioOpen(false);
              setBoardThemeOpen(false);
              setAiDifficultyOpen(false);
              setLightingPanelOpen((prev) => !prev);
            }}
          >
            <span
              className="hud-lighting-dot"
              aria-hidden="true"
              style={{
                background: (() => {
                  const p =
                    LIGHTING_PRESET_OPTIONS.find((item) => item.id === activeLightingPreset) ||
                    LIGHTING_PRESET_OPTIONS[0];
                  return `radial-gradient(circle at 30% 28%, ${p.swatches[1]} 0%, ${p.swatches[2]} 52%, ${p.swatches[0]} 100%)`;
                })(),
              }}
            />
            <span>Lighting</span>
          </button>

          <button
            type="button"
            className={`hud-btn hud-btn-clock ${clockEnabled ? 'active' : ''}`}
            id="btn-chess-clock"
            aria-pressed={clockEnabled}
            title={
              clockEnabled
                ? 'Turn off Gothic Hourglass Chess Clock'
                : 'Turn on Gothic Hourglass Chess Clock'
            }
            onClick={() => {
              setMobileSheetOpen(false);
              handleSetClockEnabled((prev) => !prev);
            }}
          >
            <svg
              className="hud-clock-icon"
              viewBox="0 0 16 18"
              width="12"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 2h10M3 16h10M4.5 2v2.2c0 2 3.5 3.6 3.5 4.8s-3.5 2.8-3.5 4.8V16M11.5 2v2.2c0 2-3.5 3.6-3.5 4.8s3.5 2.8 3.5 4.8V16" />
            </svg>
            <span>{clockEnabled ? 'Clock: On' : 'Chess Clock'}</span>
          </button>

          <button
            type="button"
            className={`hud-btn hud-btn-board2d ${board2DOpen ? 'active' : ''}`}
            id="btn-board-2d"
            title="Toggle draggable 2D board synced with the main 3D board"
            onClick={() => {
              setMobileSheetOpen(false);
              handleSetBoard2DOpen((prev) => !prev);
            }}
          >
            <span className="hud-board2d-chip" aria-hidden="true">
              <span className="light" />
              <span className="dark" />
              <span className="dark" />
              <span className="light" />
            </span>
            <span>2D Board</span>
          </button>

          <button
            type="button"
            className={`hud-btn ${moveHistoryOpen ? 'active' : ''}`}
            id="btn-move-history"
            title="Toggle Move History log in standard algebraic notation"
            onClick={() => {
              setMobileSheetOpen(false);
              setMoveHistoryOpen((prev) => !prev);
            }}
          >
            {moveCount > 0 ? `Moves (${moveCount})` : 'Move History'}
          </button>

          <button
            type="button"
            className={`hud-btn hud-btn-sfx ${sfxEnabled ? 'active' : ''}`}
            id="btn-sfx-toggle"
            aria-pressed={sfxEnabled}
            title={
              sfxEnabled
                ? 'Mute stone movement and shatter sound effects'
                : 'Enable stone movement and shatter sound effects'
            }
            onClick={handleToggleSfx}
          >
            <svg
              className="hud-sfx-icon"
              viewBox="0 0 18 18"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 6.8h2.8L9.5 3.5v11l-4.2-3.3H2.5z" />
              {sfxEnabled ? (
                <>
                  <path d="M12.3 6.2a4.2 4.2 0 0 1 0 5.6" />
                  <path d="M14.6 4.1a7.2 7.2 0 0 1 0 9.8" />
                </>
              ) : (
                <>
                  <path d="M12.5 6.5l3.5 5" />
                  <path d="M16 6.5l-3.5 5" />
                </>
              )}
            </svg>
            <span>{sfxEnabled ? 'SFX: On' : 'SFX: Off'}</span>
          </button>

          <button
            type="button"
            className={`hud-btn ${musicStudioOpen || musicPlaying ? 'active' : ''}`}
            id="btn-music-studio"
            title="Open Lyria AI Music Studio for custom soundtracks, jingles, and background music"
            onClick={() => {
              setMobileSheetOpen(false);
              setBoardThemeOpen(false);
              setLightingPanelOpen(false);
              setAiDifficultyOpen(false);
              setMusicStudioOpen((prev) => !prev);
            }}
          >
            {musicPlaying ? 'Music (Playing)' : 'Music Studio'}
          </button>

          <button
            className="hud-btn"
            id="btn-hide-ui"
            title="Toggle HUD visibility (Shortcut: H)"
            onClick={() => setMobileSheetOpen(false)}
          >
            Hide UI [H]
          </button>

          <div className="mobile-sheet-hint">
            <strong>Touch:</strong> Tap Piece to Move &nbsp;•&nbsp; 1-Finger Drag: Orbit &nbsp;•&nbsp; 2-Finger Drag: Pan &nbsp;•&nbsp; Pinch: Zoom
          </div>
        </div>
      </div>

      <MoveHistoryPanel
        open={moveHistoryOpen}
        onClose={() => setMoveHistoryOpen(false)}
        onCountChange={setMoveCount}
      />

      <Board2DWidget
        open={board2DOpen}
        onClose={() => handleSetBoard2DOpen(false)}
      />

      <BoardThemePanel
        open={boardThemeOpen}
        onClose={() => setBoardThemeOpen(false)}
        activeThemeId={activeBoardTheme}
        onThemeChange={setActiveBoardTheme}
      />

      <LightingPresetPanel
        open={lightingPanelOpen}
        onClose={() => setLightingPanelOpen(false)}
        activePresetId={activeLightingPreset}
        onPresetChange={setActiveLightingPreset}
      />

      <AIDifficultyPanel
        open={aiDifficultyOpen}
        onClose={() => setAiDifficultyOpen(false)}
        activeDifficultyId={activeAIDifficulty}
        onDifficultyChange={setActiveAIDifficulty}
      />

      <MusicStudioPanel
        open={musicStudioOpen}
        onClose={() => setMusicStudioOpen(false)}
        onPlaybackChange={setMusicPlaying}
      />

      <div id="hud-bottom">
        <div className="hint-pill" id="controls-hint">
          <strong>Controls:</strong> Click Piece to Move &nbsp;•&nbsp; Left-Drag: Orbit &nbsp;•&nbsp; Right-Drag: Pan &nbsp;•&nbsp; Scroll: Zoom &nbsp;•&nbsp; WASD + R/F: Fly Cam &nbsp;•&nbsp; H: Hide UI
        </div>
        <div className="captured-tray-mount" id="captured-tray">
          <CapturedPiecesTray activeThemeId={activeBoardTheme} />
        </div>
      </div>

      <div id="checkmate-overlay" role="status" aria-live="polite">
        <div className="checkmate-banner">
          <div className="checkmate-ornament">✦ &nbsp; Sanctum Judgment &nbsp; ✦</div>
          <div className="checkmate-crown" id="checkmate-crown">♔</div>
          <div className="checkmate-title" id="checkmate-title">Checkmate</div>
          <div className="checkmate-rule"></div>
          <div className="checkmate-subtitle" id="checkmate-subtitle">
            White Triumphs • The Black King Has Fallen
          </div>
          <div className="checkmate-actions">
            <button className="checkmate-btn" id="btn-checkmate-replay">
              Replay King Fall
            </button>
            <button className="checkmate-btn" id="btn-checkmate-newgame">
              New Game
            </button>
            <button className="checkmate-btn secondary" id="btn-checkmate-dismiss">
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
