import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';

export type MusicMode = 'background' | 'soundtrack' | 'jingle';
export type LyriaModel = 'lyria-3-clip-preview' | 'lyria-3-pro-preview';

export interface GeneratedTrack {
  id: string;
  title: string;
  prompt: string;
  mode: MusicMode;
  model: LyriaModel;
  audioDataUrl: string;
  mimeType: string;
  lyrics: string;
  imagePreviewUrl: string | null;
  createdAt: string;
}

interface MusicStudioPanelProps {
  open: boolean;
  onClose: () => void;
  onPlaybackChange?: (isPlaying: boolean) => void;
}

interface WizardChessWindow {
  wizardChess?: {
    captureSceneSnapshot?: (maxWidth?: number) => string | null;
  };
}

const PROMPT_PRESETS: Array<{ label: string; mode: MusicMode; prompt: string }> = [
  {
    label: 'Cathedral Organ',
    mode: 'background',
    prompt: 'Gothic cathedral pipe organ, deep cellos, and resonant choir pads in D minor, solemn and majestic',
  },
  {
    label: 'Battle Soundtrack',
    mode: 'soundtrack',
    prompt: 'Cinematic dark fantasy orchestral duel with brass swells, timpani, and tense staccato strings',
  },
  {
    label: 'Capture Jingle',
    mode: 'jingle',
    prompt: 'Dramatic orchestral stone-impact stinger with low brass hit, timpani roll, and sharp cymbal crash',
  },
  {
    label: 'Checkmate Fanfare',
    mode: 'jingle',
    prompt: 'Triumphant royal cathedral brass and choir victory fanfare, bold final cadence',
  },
];

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getFileExtension(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('flac')) return 'flac';
  return 'mp3';
}

function buildTrackTitle(prompt: string, mode: MusicMode, hasImage: boolean): string {
  const cleaned = prompt.trim();
  if (!cleaned) {
    if (hasImage) {
      return mode === 'jingle' ? 'Scene-Inspired Jingle' : 'Sanctum Vision Score';
    }
    return mode === 'jingle' ? 'Custom Jingle' : 'Custom Track';
  }
  const words = cleaned.split(/\s+/).slice(0, 5).join(' ');
  return cleaned.length > words.length ? `${words}...` : words;
}

export default function MusicStudioPanel({
  open,
  onClose,
  onPlaybackChange,
}: MusicStudioPanelProps) {
  const [mode, setMode] = useState<MusicMode>('background');
  const [model, setModel] = useState<LyriaModel>('lyria-3-pro-preview');
  const [prompt, setPrompt] = useState<string>(PROMPT_PRESETS[0].prompt);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageLabel, setImageLabel] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tracks, setTracks] = useState<GeneratedTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [backgroundTrackId, setBackgroundTrackId] = useState<string | null>(null);
  const [captureCueTrackId, setCaptureCueTrackId] = useState<string | null>(null);
  const [checkmateCueTrackId, setCheckmateCueTrackId] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(0.72);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [expandedLyricsId, setExpandedLyricsId] = useState<string | null>(null);

  const mainAudioRef = useRef<HTMLAudioElement | null>(null);
  const cueAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeTrack = tracks.find((t) => t.id === activeTrackId) || null;

  useEffect(() => {
    onPlaybackChange?.(isPlaying);
  }, [isPlaying, onPlaybackChange]);

  useEffect(() => {
    if (mainAudioRef.current) {
      mainAudioRef.current.volume = volume;
      mainAudioRef.current.loop = isLooping;
    }
  }, [volume, isLooping]);

  useEffect(() => {
    const audioEl = mainAudioRef.current;
    if (!audioEl || !activeTrack) return;
    if (audioEl.src !== activeTrack.audioDataUrl) {
      audioEl.src = activeTrack.audioDataUrl;
      audioEl.load();
    }
  }, [activeTrack]);

  // Play assigned Lyria jingles on 3D Wizard Chess events (capture / checkmate)
  useEffect(() => {
    const playCueTrack = (trackId: string | null) => {
      if (!trackId) return;
      const cueTrack = tracks.find((t) => t.id === trackId);
      const cueEl = cueAudioRef.current;
      if (!cueTrack || !cueEl) return;

      const mainEl = mainAudioRef.current;
      const prevMainVolume = mainEl ? mainEl.volume : volume;
      if (mainEl && !mainEl.paused) {
        mainEl.volume = Math.max(0.12, prevMainVolume * 0.25);
      }

      cueEl.src = cueTrack.audioDataUrl;
      cueEl.volume = Math.min(1, volume + 0.12);
      cueEl.currentTime = 0;

      const restoreVolume = () => {
        if (mainAudioRef.current) {
          mainAudioRef.current.volume = volume;
        }
      };
      cueEl.onended = restoreVolume;
      cueEl.onerror = restoreVolume;
      cueEl.play().catch(() => {
        restoreVolume();
      });
    };

    const handleCapture = () => {
      playCueTrack(captureCueTrackId);
    };
    const handleCheckmate = () => {
      playCueTrack(checkmateCueTrackId);
    };

    window.addEventListener('wizardchess:capture', handleCapture);
    window.addEventListener('wizardchess:checkmate', handleCheckmate);
    return () => {
      window.removeEventListener('wizardchess:capture', handleCapture);
      window.removeEventListener('wizardchess:checkmate', handleCheckmate);
    };
  }, [tracks, captureCueTrackId, checkmateCueTrackId, volume]);

  const handleModeChange = (nextMode: MusicMode) => {
    setMode(nextMode);
    if (nextMode === 'jingle') {
      setModel('lyria-3-clip-preview');
      setIsLooping(false);
    } else {
      setModel('lyria-3-pro-preview');
      setIsLooping(true);
    }
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPEG, or WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Please choose an image smaller than 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageLabel(file.name);
        setErrorMsg(null);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read the selected image file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSnapScene = () => {
    const win = window as unknown as WizardChessWindow;
    const snap = win.wizardChess?.captureSceneSnapshot?.(768);
    if (!snap) {
      setErrorMsg('3D scene is still loading. Try again once the cathedral board appears.');
      return;
    }
    setImageDataUrl(snap);
    setImageLabel('3D Sanctum Snapshot');
    setErrorMsg(null);
  };

  const playTrackNow = async (track: GeneratedTrack, shouldLoop?: boolean) => {
    const audioEl = mainAudioRef.current;
    if (!audioEl) return;
    setActiveTrackId(track.id);
    if (typeof shouldLoop === 'boolean') {
      setIsLooping(shouldLoop);
      audioEl.loop = shouldLoop;
    }
    if (audioEl.src !== track.audioDataUrl) {
      audioEl.src = track.audioDataUrl;
    }
    audioEl.currentTime = 0;
    audioEl.volume = volume;
    try {
      await audioEl.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleTogglePlay = async () => {
    const audioEl = mainAudioRef.current;
    if (!audioEl || !activeTrack) return;
    if (audioEl.paused) {
      try {
        await audioEl.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      audioEl.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    if (mainAudioRef.current && Number.isFinite(nextTime)) {
      mainAudioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt && !imageDataUrl) {
      setErrorMsg('Enter a music prompt or attach an image / 3D scene snapshot first.');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/music/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmedPrompt,
          mode,
          model,
          imageData: imageDataUrl || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        audioDataUrl?: string;
        mimeType?: string;
        lyrics?: string;
        model?: LyriaModel;
        mode?: MusicMode;
        error?: string;
      };

      if (!response.ok || !payload.audioDataUrl) {
        setErrorMsg(payload.error || `Music generation failed (HTTP ${response.status}).`);
        return;
      }

      const newTrack: GeneratedTrack = {
        id: `lyria-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: buildTrackTitle(trimmedPrompt, mode, Boolean(imageDataUrl)),
        prompt: trimmedPrompt || 'Composed from visual scene inspiration',
        mode: payload.mode || mode,
        model: payload.model || model,
        audioDataUrl: payload.audioDataUrl,
        mimeType: payload.mimeType || 'audio/mpeg',
        lyrics: payload.lyrics || '',
        imagePreviewUrl: imageDataUrl,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setTracks((prev) => [newTrack, ...prev]);

      if (newTrack.mode === 'background') {
        setBackgroundTrackId(newTrack.id);
        await playTrackNow(newTrack, true);
      } else if (newTrack.mode === 'soundtrack') {
        await playTrackNow(newTrack, false);
      } else {
        await playTrackNow(newTrack, false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Network error communicating with the Lyria music endpoint.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSetAsBackground = (track: GeneratedTrack) => {
    setBackgroundTrackId(track.id);
    playTrackNow(track, true);
  };

  const handleDeleteTrack = (id: string) => {
    if (activeTrackId === id && mainAudioRef.current) {
      mainAudioRef.current.pause();
      mainAudioRef.current.removeAttribute('src');
      setIsPlaying(false);
      setActiveTrackId(null);
      setCurrentTime(0);
      setDuration(0);
    }
    if (backgroundTrackId === id) setBackgroundTrackId(null);
    if (captureCueTrackId === id) setCaptureCueTrackId(null);
    if (checkmateCueTrackId === id) setCheckmateCueTrackId(null);
    setTracks((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <>
      <audio
        ref={mainAudioRef}
        onTimeUpdate={() => {
          if (mainAudioRef.current) {
            setCurrentTime(mainAudioRef.current.currentTime);
          }
        }}
        onLoadedMetadata={() => {
          if (mainAudioRef.current) {
            setDuration(mainAudioRef.current.duration || 0);
          }
        }}
        onEnded={() => {
          if (!isLooping) {
            setIsPlaying(false);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      <audio ref={cueAudioRef} />

      <aside
        id="music-studio-drawer"
        className={`music-studio-drawer ${open ? 'open' : ''}`}
        aria-label="Lyria AI Music Studio"
        aria-hidden={!open}
      >
        <div className="music-studio-header">
          <div>
            <h2 className="music-studio-title">Sanctum Music Studio</h2>
            <p className="music-studio-sub">Lyria AI · Soundtracks, Jingles &amp; Background Scores</p>
          </div>
          <button
            type="button"
            className="music-studio-close"
            id="btn-music-close"
            onClick={onClose}
            aria-label="Close Music Studio"
          >
            Close
          </button>
        </div>

        <div className="music-studio-body">
          <div className="music-field-group">
            <span className="music-field-label">Composition Mode</span>
            <div className="music-segmented" role="group" aria-label="Music Mode">
              <button
                type="button"
                className={`music-seg-btn ${mode === 'background' ? 'active' : ''}`}
                onClick={() => handleModeChange('background')}
              >
                Background
              </button>
              <button
                type="button"
                className={`music-seg-btn ${mode === 'soundtrack' ? 'active' : ''}`}
                onClick={() => handleModeChange('soundtrack')}
              >
                Soundtrack
              </button>
              <button
                type="button"
                className={`music-seg-btn ${mode === 'jingle' ? 'active' : ''}`}
                onClick={() => handleModeChange('jingle')}
              >
                Jingle
              </button>
            </div>
          </div>

          <div className="music-field-group">
            <span className="music-field-label">Lyria Model</span>
            <div className="music-segmented" role="group" aria-label="Lyria Model">
              <button
                type="button"
                className={`music-seg-btn ${model === 'lyria-3-pro-preview' ? 'active' : ''}`}
                onClick={() => setModel('lyria-3-pro-preview')}
              >
                Lyria Pro (Full)
              </button>
              <button
                type="button"
                className={`music-seg-btn ${model === 'lyria-3-clip-preview' ? 'active' : ''}`}
                onClick={() => setModel('lyria-3-clip-preview')}
              >
                Lyria Clip (30s)
              </button>
            </div>
          </div>

          <div className="music-field-group">
            <label className="music-field-label" htmlFor="music-prompt-input">
              Musical Prompt
            </label>
            <textarea
              id="music-prompt-input"
              className="music-prompt-textarea"
              rows={3}
              maxLength={1200}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe instruments, tempo, key, or mood (e.g., gothic pipe organ, tense cello ostinato, victory brass fanfare)..."
            />
            <div className="music-presets-row">
              {PROMPT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="music-preset-btn"
                  onClick={() => {
                    handleModeChange(preset.mode);
                    setPrompt(preset.prompt);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="music-field-group">
            <div className="music-field-label-row">
              <span className="music-field-label">Image Inspiration (Optional)</span>
              <span className="music-field-hint">Compose from artwork or 3D view</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="music-hidden-file"
              onChange={handleImageUpload}
            />

            <div className="music-image-actions">
              <button
                type="button"
                className="music-secondary-btn"
                id="btn-music-snap-scene"
                onClick={handleSnapScene}
              >
                Snap 3D Scene
              </button>
              <button
                type="button"
                className="music-secondary-btn"
                id="btn-music-upload-image"
                onClick={() => fileInputRef.current?.click()}
              >
                Upload Image
              </button>
            </div>

            {imageDataUrl && (
              <div className="music-image-preview-wrap">
                <img
                  src={imageDataUrl}
                  alt={imageLabel || 'Visual inspiration for music generation'}
                  className="music-image-preview"
                />
                <div className="music-image-meta">
                  <span className="music-image-name">{imageLabel || 'Attached Image'}</span>
                  <button
                    type="button"
                    className="music-text-btn"
                    onClick={() => {
                      setImageDataUrl(null);
                      setImageLabel('');
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="music-error-box" role="alert">
              <p className="music-error-text">{errorMsg}</p>
              <button
                type="button"
                className="music-text-btn"
                onClick={() => setErrorMsg(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          <button
            type="button"
            id="btn-music-generate"
            className="music-generate-btn"
            disabled={isGenerating}
            onClick={handleGenerate}
          >
            {isGenerating
              ? 'Composing with Lyria...'
              : mode === 'jingle'
                ? 'Generate Jingle'
                : mode === 'background'
                  ? 'Generate Background Music'
                  : 'Generate Soundtrack'}
          </button>

          {activeTrack && (
            <div className="music-player-card">
              <div className="music-player-top">
                <div className="music-player-info">
                  <div className="music-player-title">{activeTrack.title}</div>
                  <div className="music-player-meta">
                    {activeTrack.mode} · {activeTrack.model === 'lyria-3-clip-preview' ? 'Lyria Clip' : 'Lyria Pro'}
                  </div>
                </div>
                <button
                  type="button"
                  className="music-play-btn"
                  onClick={handleTogglePlay}
                >
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
              </div>

              <div className="music-scrubber-row">
                <span className="music-time-num">{formatAudioTime(currentTime)}</span>
                <input
                  type="range"
                  className="music-range"
                  min={0}
                  max={duration > 0 ? duration : 1}
                  step={0.1}
                  value={Math.min(currentTime, duration > 0 ? duration : 1)}
                  onChange={handleSeek}
                  aria-label="Seek track position"
                />
                <span className="music-time-num">{formatAudioTime(duration)}</span>
              </div>

              <div className="music-player-controls">
                <label className="music-volume-wrap">
                  <span>Volume</span>
                  <input
                    type="range"
                    className="music-range music-volume-slider"
                    min={0}
                    max={1}
                    step={0.02}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Music volume"
                  />
                </label>

                <button
                  type="button"
                  className={`music-mini-btn ${isLooping ? 'active' : ''}`}
                  onClick={() => setIsLooping((prev) => !prev)}
                >
                  Loop: {isLooping ? 'On' : 'Off'}
                </button>

                <a
                  href={activeTrack.audioDataUrl}
                  download={`wizard-chess-${activeTrack.mode}.${getFileExtension(activeTrack.mimeType)}`}
                  className="music-mini-btn music-download-link"
                >
                  Download
                </a>
              </div>
            </div>
          )}

          <div className="music-library-section">
            <div className="music-field-label-row">
              <span className="music-field-label">Generated Tracks</span>
              <span className="music-field-hint">{tracks.length} created</span>
            </div>

            {tracks.length === 0 ? (
              <p className="music-empty-text">
                No tracks composed yet. Enter a prompt or snap the 3D Cathedral view above to generate custom music.
              </p>
            ) : (
              <div className="music-track-list">
                {tracks.map((track) => {
                  const isCurrent = track.id === activeTrackId;
                  const isBg = track.id === backgroundTrackId;
                  const isCaptureCue = track.id === captureCueTrackId;
                  const isCheckmateCue = track.id === checkmateCueTrackId;
                  const lyricsExpanded = expandedLyricsId === track.id;

                  return (
                    <div
                      key={track.id}
                      className={`music-track-item ${isCurrent ? 'active' : ''}`}
                    >
                      <div className="music-track-row">
                        {track.imagePreviewUrl && (
                          <img
                            src={track.imagePreviewUrl}
                            alt=""
                            className="music-track-thumb"
                          />
                        )}
                        <div className="music-track-details">
                          <div className="music-track-name">{track.title}</div>
                          <div className="music-track-sub">
                            {track.mode} · {track.model === 'lyria-3-clip-preview' ? 'Clip' : 'Pro'} · {track.createdAt}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="music-mini-btn"
                          onClick={() => {
                            if (isCurrent) {
                              handleTogglePlay();
                            } else {
                              playTrackNow(track, track.mode === 'background');
                            }
                          }}
                        >
                          {isCurrent && isPlaying ? 'Pause' : 'Play'}
                        </button>
                      </div>

                      <div className="music-track-actions">
                        <button
                          type="button"
                          className={`music-mini-btn ${isBg ? 'active' : ''}`}
                          onClick={() =>
                            isBg ? setBackgroundTrackId(null) : handleSetAsBackground(track)
                          }
                        >
                          {isBg ? 'Background ✓' : 'Set Background'}
                        </button>
                        <button
                          type="button"
                          className={`music-mini-btn ${isCaptureCue ? 'active' : ''}`}
                          onClick={() =>
                            setCaptureCueTrackId(isCaptureCue ? null : track.id)
                          }
                        >
                          {isCaptureCue ? 'Capture Cue ✓' : 'On Capture'}
                        </button>
                        <button
                          type="button"
                          className={`music-mini-btn ${isCheckmateCue ? 'active' : ''}`}
                          onClick={() =>
                            setCheckmateCueTrackId(isCheckmateCue ? null : track.id)
                          }
                        >
                          {isCheckmateCue ? 'Checkmate Cue ✓' : 'On Checkmate'}
                        </button>
                        {track.lyrics && (
                          <button
                            type="button"
                            className="music-mini-btn"
                            onClick={() =>
                              setExpandedLyricsId(lyricsExpanded ? null : track.id)
                            }
                          >
                            {lyricsExpanded ? 'Hide Notes' : 'Notes'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="music-mini-btn danger"
                          onClick={() => handleDeleteTrack(track.id)}
                        >
                          Remove
                        </button>
                      </div>

                      {lyricsExpanded && track.lyrics && (
                        <pre className="music-track-lyrics">{track.lyrics}</pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
