import { useEffect, useState } from 'react';

export type BoardThemeId = 'gothic-obsidian' | 'aged-alabaster' | 'bloodstone';

export interface BoardThemeOption {
  id: BoardThemeId;
  name: string;
  subtitle: string;
  lightPreview: string;
  darkPreview: string;
  trimPreview: string;
}

export const BOARD_THEME_STORAGE_KEY = 'wizard_chess_board_theme';

export const BOARD_THEME_OPTIONS: BoardThemeOption[] = [
  {
    id: 'gothic-obsidian',
    name: 'Gothic Obsidian',
    subtitle: 'Carrara Ivory & Volcanic Slate',
    lightPreview: '#ded6c6',
    darkPreview: '#151923',
    trimPreview: '#d4af37',
  },
  {
    id: 'aged-alabaster',
    name: 'Aged Alabaster',
    subtitle: 'Honey Travertine & Antiqued Umber',
    lightPreview: '#efe4cf',
    darkPreview: '#6a5540',
    trimPreview: '#c7b286',
  },
  {
    id: 'bloodstone',
    name: 'Bloodstone',
    subtitle: 'Rose Travertine & Imperial Jasper',
    lightPreview: '#dcc7c0',
    darkPreview: '#381117',
    trimPreview: '#c27a48',
  },
];

interface WizardChessThemeWindow {
  wizardChess?: {
    BOARD_THEMES?: BoardThemeOption[];
    setBoardTheme?: (id: BoardThemeId) => { id: BoardThemeId } | undefined;
    getBoardTheme?: () => BoardThemeOption | undefined;
  };
}

interface BoardThemePanelProps {
  open: boolean;
  onClose: () => void;
  activeThemeId: BoardThemeId;
  onThemeChange: (id: BoardThemeId) => void;
}

export function readInitialBoardThemeId(): BoardThemeId {
  try {
    const saved = localStorage.getItem(BOARD_THEME_STORAGE_KEY);
    if (saved && BOARD_THEME_OPTIONS.some((t) => t.id === saved)) {
      return saved as BoardThemeId;
    }
  } catch {
    // ignore storage errors
  }
  return 'gothic-obsidian';
}

export default function BoardThemePanel({
  open,
  onClose,
  activeThemeId,
  onThemeChange,
}: BoardThemePanelProps) {
  const [themes, setThemes] = useState<BoardThemeOption[]>(BOARD_THEME_OPTIONS);

  useEffect(() => {
    const win = window as unknown as WizardChessThemeWindow;
    if (Array.isArray(win.wizardChess?.BOARD_THEMES) && win.wizardChess.BOARD_THEMES.length > 0) {
      setThemes(win.wizardChess.BOARD_THEMES);
    }
    const current = win.wizardChess?.getBoardTheme?.();
    if (current?.id && current.id !== activeThemeId) {
      onThemeChange(current.id);
    }

    const handleThemeEvent = (e: Event) => {
      const custom = e as CustomEvent<{ theme?: BoardThemeOption }>;
      const nextId = custom.detail?.theme?.id;
      if (nextId) {
        onThemeChange(nextId);
      }
    };

    window.addEventListener('wizardchess:boardtheme', handleThemeEvent);
    return () => {
      window.removeEventListener('wizardchess:boardtheme', handleThemeEvent);
    };
  }, [activeThemeId, onThemeChange]);

  const handleSelectTheme = (id: BoardThemeId) => {
    const win = window as unknown as WizardChessThemeWindow;
    if (win.wizardChess?.setBoardTheme) {
      win.wizardChess.setBoardTheme(id);
    } else {
      try {
        localStorage.setItem(BOARD_THEME_STORAGE_KEY, id);
      } catch {
        // ignore storage errors
      }
    }
    onThemeChange(id);
  };

  return (
    <aside
      id="board-theme-panel"
      className={`board-theme-panel ${open ? 'open' : ''}`}
      aria-label="Board Material Customizer"
      aria-hidden={!open}
    >
      <div className="board-theme-header">
        <div>
          <h2 className="board-theme-title">Board Material</h2>
          <p className="board-theme-sub">Select marble finish &amp; trim</p>
        </div>
        <button
          type="button"
          className="board-theme-close"
          id="btn-board-theme-close"
          onClick={onClose}
          aria-label="Close Board Material Customizer"
        >
          Close
        </button>
      </div>

      <div className="board-theme-options" role="radiogroup" aria-label="Marble board themes">
        {themes.map((theme) => {
          const isActive = theme.id === activeThemeId;
          return (
            <button
              key={theme.id}
              type="button"
              id={`theme-opt-${theme.id}`}
              role="radio"
              aria-checked={isActive}
              className={`board-theme-option ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectTheme(theme.id)}
            >
              <span
                className="board-theme-swatch"
                style={{ borderColor: theme.trimPreview }}
                aria-hidden="true"
              >
                <span
                  className="swatch-sq swatch-light"
                  style={{ backgroundColor: theme.lightPreview }}
                />
                <span
                  className="swatch-sq swatch-dark"
                  style={{ backgroundColor: theme.darkPreview }}
                />
                <span
                  className="swatch-sq swatch-dark"
                  style={{ backgroundColor: theme.darkPreview }}
                />
                <span
                  className="swatch-sq swatch-light"
                  style={{ backgroundColor: theme.lightPreview }}
                />
              </span>

              <span className="board-theme-info">
                <span className="board-theme-name">{theme.name}</span>
                <span className="board-theme-desc">{theme.subtitle}</span>
              </span>

              <span className="board-theme-state" aria-hidden="true">
                {isActive ? '✓ Active' : 'Select'}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
