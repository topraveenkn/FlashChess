import { useEffect, useState } from 'react';

export type LightingPresetId =
  | 'sanctum-classic'
  | 'midnight-crypt'
  | 'golden-hour'
  | 'altar-candlelight';

export interface LightingPresetOption {
  id: LightingPresetId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
}

export const LIGHTING_PRESET_STORAGE_KEY = 'wizard_chess_lighting_preset';

export const LIGHTING_PRESET_OPTIONS: LightingPresetOption[] = [
  {
    id: 'sanctum-classic',
    name: 'Sanctum Classic',
    subtitle: 'Balanced Firelight & Moonlit Clerestory',
    swatches: ['#121829', '#d4af37', '#68a8ff'],
  },
  {
    id: 'midnight-crypt',
    name: 'Moody Midnight Crypt',
    subtitle: 'Deep Sapphire Shadows & Cold Moonbeams',
    swatches: ['#060b1c', '#7aa7ff', '#3b5fa8'],
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour Stained Glass',
    subtitle: 'Radiant Amber Sunbeams & Sunlit Tracery',
    swatches: ['#2b190d', '#ffbe55', '#f28735'],
  },
  {
    id: 'altar-candlelight',
    name: 'Altar Candlelight',
    subtitle: 'Intimate Flame & Shadowed Vaults',
    swatches: ['#140906', '#ff8c2b', '#ffd075'],
  },
];

interface WizardChessLightingWindow {
  wizardChess?: {
    LIGHTING_PRESETS?: LightingPresetOption[];
    setLightingPreset?: (id: LightingPresetId) => { id: LightingPresetId } | undefined;
    getLightingPreset?: () => LightingPresetOption | undefined;
  };
}

interface LightingPresetPanelProps {
  open: boolean;
  onClose: () => void;
  activePresetId: LightingPresetId;
  onPresetChange: (id: LightingPresetId) => void;
}

export function readInitialLightingPresetId(): LightingPresetId {
  try {
    const saved = localStorage.getItem(LIGHTING_PRESET_STORAGE_KEY);
    if (saved && LIGHTING_PRESET_OPTIONS.some((p) => p.id === saved)) {
      return saved as LightingPresetId;
    }
  } catch {
    // ignore storage errors
  }
  return 'sanctum-classic';
}

export default function LightingPresetPanel({
  open,
  onClose,
  activePresetId,
  onPresetChange,
}: LightingPresetPanelProps) {
  const [presets, setPresets] = useState<LightingPresetOption[]>(LIGHTING_PRESET_OPTIONS);

  useEffect(() => {
    const win = window as unknown as WizardChessLightingWindow;
    if (
      Array.isArray(win.wizardChess?.LIGHTING_PRESETS) &&
      win.wizardChess.LIGHTING_PRESETS.length > 0
    ) {
      setPresets(win.wizardChess.LIGHTING_PRESETS);
    }
    const current = win.wizardChess?.getLightingPreset?.();
    if (current?.id && current.id !== activePresetId) {
      onPresetChange(current.id);
    }

    const handleLightingEvent = (e: Event) => {
      const custom = e as CustomEvent<{ preset?: LightingPresetOption }>;
      const nextId = custom.detail?.preset?.id;
      if (nextId) {
        onPresetChange(nextId);
      }
    };

    window.addEventListener('wizardchess:lightingpreset', handleLightingEvent);
    return () => {
      window.removeEventListener('wizardchess:lightingpreset', handleLightingEvent);
    };
  }, [activePresetId, onPresetChange]);

  const handleSelectPreset = (id: LightingPresetId) => {
    const win = window as unknown as WizardChessLightingWindow;
    if (win.wizardChess?.setLightingPreset) {
      win.wizardChess.setLightingPreset(id);
    } else {
      try {
        localStorage.setItem(LIGHTING_PRESET_STORAGE_KEY, id);
      } catch {
        // ignore storage errors
      }
    }
    onPresetChange(id);
  };

  return (
    <aside
      id="lighting-preset-panel"
      className={`lighting-preset-panel ${open ? 'open' : ''}`}
      aria-label="Cathedral Lighting Presets"
      aria-hidden={!open}
    >
      <div className="lighting-preset-header">
        <div>
          <h2 className="lighting-preset-title">Cathedral Lighting</h2>
          <p className="lighting-preset-sub">Select atmosphere &amp; stained-glass mood</p>
        </div>
        <button
          type="button"
          className="lighting-preset-close"
          id="btn-lighting-close"
          onClick={onClose}
          aria-label="Close Cathedral Lighting Presets"
        >
          Close
        </button>
      </div>

      <div
        className="lighting-preset-options"
        role="radiogroup"
        aria-label="Cathedral lighting presets"
      >
        {presets.map((preset) => {
          const isActive = preset.id === activePresetId;
          const [shadowHex, keyHex, accentHex] = preset.swatches;
          return (
            <button
              key={preset.id}
              type="button"
              id={`lighting-opt-${preset.id}`}
              role="radio"
              aria-checked={isActive}
              className={`lighting-preset-option ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectPreset(preset.id)}
            >
              <span
                className="lighting-preset-swatch"
                style={{
                  background: `radial-gradient(circle at 30% 28%, ${keyHex} 0%, ${accentHex} 46%, ${shadowHex} 100%)`,
                  borderColor: keyHex,
                }}
                aria-hidden="true"
              />

              <span className="lighting-preset-info">
                <span className="lighting-preset-name">{preset.name}</span>
                <span className="lighting-preset-desc">{preset.subtitle}</span>
              </span>

              <span className="lighting-preset-state" aria-hidden="true">
                {isActive ? '✓ Active' : 'Select'}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
