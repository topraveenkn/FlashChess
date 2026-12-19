export type StonePieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export type StoneSurfaceMaterialId = 'gothic-obsidian' | 'aged-alabaster' | 'bloodstone';

interface PieceAcousticProfile {
  weight: number;
  rumbleFreq: number;
  gritFreq: number;
  thudFreq: number;
  modalBase: number;
}

interface SurfaceAcousticProfile {
  name: string;
  rumbleScale: number;
  gritScale: number;
  dustGainScale: number;
  modalScale: number;
  modalQ: number;
  crackBrightScale: number;
  shardFreqScale: number;
  shardQ: number;
  reverbSendScale: number;
  seamTickGain: number;
  saturationDrive: number;
}

const SURFACE_ACOUSTICS: Record<StoneSurfaceMaterialId, SurfaceAcousticProfile> = {
  'gothic-obsidian': {
    name: 'Gothic Obsidian',
    rumbleScale: 0.96,
    gritScale: 1.18,
    dustGainScale: 1.25,
    modalScale: 1.22,
    modalQ: 11.5,
    crackBrightScale: 1.26,
    shardFreqScale: 1.28,
    shardQ: 8.6,
    reverbSendScale: 1.08,
    seamTickGain: 1.15,
    saturationDrive: 2.35,
  },
  'aged-alabaster': {
    name: 'Aged Alabaster',
    rumbleScale: 1.08,
    gritScale: 0.88,
    dustGainScale: 1.38,
    modalScale: 0.84,
    modalQ: 5.4,
    crackBrightScale: 0.82,
    shardFreqScale: 0.84,
    shardQ: 4.9,
    reverbSendScale: 0.94,
    seamTickGain: 0.82,
    saturationDrive: 1.85,
  },
  bloodstone: {
    name: 'Bloodstone',
    rumbleScale: 0.82,
    gritScale: 1.02,
    dustGainScale: 0.92,
    modalScale: 0.94,
    modalQ: 7.8,
    crackBrightScale: 0.98,
    shardFreqScale: 0.95,
    shardQ: 6.4,
    reverbSendScale: 1.14,
    seamTickGain: 1.02,
    saturationDrive: 2.7,
  },
};

const PIECE_ACOUSTICS: Record<StonePieceType, PieceAcousticProfile> = {
  pawn: {
    weight: 0.72,
    rumbleFreq: 132,
    gritFreq: 620,
    thudFreq: 126,
    modalBase: 1120,
  },
  knight: {
    weight: 0.9,
    rumbleFreq: 106,
    gritFreq: 490,
    thudFreq: 98,
    modalBase: 920,
  },
  bishop: {
    weight: 0.86,
    rumbleFreq: 112,
    gritFreq: 530,
    thudFreq: 106,
    modalBase: 990,
  },
  rook: {
    weight: 1.12,
    rumbleFreq: 82,
    gritFreq: 355,
    thudFreq: 76,
    modalBase: 760,
  },
  queen: {
    weight: 1.04,
    rumbleFreq: 90,
    gritFreq: 410,
    thudFreq: 84,
    modalBase: 840,
  },
  king: {
    weight: 1.18,
    rumbleFreq: 74,
    gritFreq: 315,
    thudFreq: 68,
    modalBase: 700,
  },
};

const SFX_ENABLED_STORAGE_KEY = 'wizard_chess_sfx_enabled';

export interface StoneGrindOptions {
  pieceType?: string;
  pan?: number;
  intensity?: number;
  pitchOffset?: number;
}

export interface StoneGrindHandle {
  update: (speedNorm: number, pan?: number, dt?: number) => void;
  stop: (options?: { settle?: boolean; settleIntensity?: number; pan?: number }) => void;
}

function getPieceProfile(pieceType?: string): PieceAcousticProfile {
  const key = (pieceType || 'pawn').toLowerCase() as StonePieceType;
  return PIECE_ACOUSTICS[key] || PIECE_ACOUSTICS.pawn;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function createSoftSaturationCurve(amount = 2.4): Float32Array<ArrayBuffer> {
  const samples = 512;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

class StoneAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbInput: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbReturn: GainNode | null = null;

  private brownBuffer: AudioBuffer | null = null;
  private gritBuffer: AudioBuffer | null = null;
  private crispBuffer: AudioBuffer | null = null;
  private crackleBuffer: AudioBuffer | null = null;
  private saturationCurves: Partial<Record<StoneSurfaceMaterialId, Float32Array<ArrayBuffer>>> = {};

  private surfaceMaterial: StoneSurfaceMaterialId = 'gothic-obsidian';
  private enabled: boolean = true;
  private masterVolume: number = 0.88;
  private activeGrinds: Set<StoneGrindHandle> = new Set();
  private lastDebrisClinkMs = 0;
  private unlockListenersBound = false;

  constructor() {
    this.enabled = this.readStoredEnabled();
    this.bindAutoUnlock();
  }

  private readStoredEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(SFX_ENABLED_STORAGE_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    } catch {
      // ignore storage errors
    }
    return true;
  }

  private bindAutoUnlock(): void {
    if (typeof window === 'undefined' || this.unlockListenersBound) return;
    this.unlockListenersBound = true;
    const handleUnlock = () => {
      if (this.enabled) {
        this.ensureContext();
      }
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', handleUnlock);
        window.removeEventListener('keydown', handleUnlock);
      }
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    const resolved = Boolean(next);
    this.enabled = resolved;
    try {
      window.localStorage.setItem(SFX_ENABLED_STORAGE_KEY, String(resolved));
    } catch {
      // ignore storage errors
    }
    if (!resolved) {
      this.stopAllGrinds();
    } else {
      this.ensureContext();
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(resolved ? this.masterVolume : 0, now, 0.02);
    }
    return this.enabled;
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public setVolume(vol: number): number {
    this.masterVolume = clamp(Number(vol) || 0, 0, 1);
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.02);
    }
    return this.masterVolume;
  }

  public setSurfaceMaterial(materialId: string): StoneSurfaceMaterialId {
    if (
      materialId === 'gothic-obsidian' ||
      materialId === 'aged-alabaster' ||
      materialId === 'bloodstone'
    ) {
      this.surfaceMaterial = materialId;
    } else {
      this.surfaceMaterial = 'gothic-obsidian';
    }
    return this.surfaceMaterial;
  }

  public getSurfaceMaterial(): StoneSurfaceMaterialId {
    return this.surfaceMaterial;
  }

  private getSurfaceProfile(): SurfaceAcousticProfile {
    return SURFACE_ACOUSTICS[this.surfaceMaterial] || SURFACE_ACOUSTICS['gothic-obsidian'];
  }

  private getSaturationCurve(): Float32Array<ArrayBuffer> {
    let curve = this.saturationCurves[this.surfaceMaterial];
    if (!curve) {
      curve = createSoftSaturationCurve(this.getSurfaceProfile().saturationDrive);
      this.saturationCurves[this.surfaceMaterial] = curve;
    }
    return curve;
  }

  public worldXToPan(worldX: number): number {
    return clamp(worldX / 1.48, -0.68, 0.68);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.enabled) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
      this.buildMasterGraph(this.ctx);
      this.buildNoiseBuffers(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Browser will resume on next user gesture
      });
    }

    return this.ctx;
  }

  private buildMasterGraph(ctx: AudioContext): void {
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.16;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.enabled ? this.masterVolume : 0;

    this.masterGain.connect(this.compressor);
    this.compressor.connect(ctx.destination);

    // Procedural Gothic Cathedral Stone Reverb (warm early reflections + damped stone hall tail)
    this.reverbInput = ctx.createGain();
    this.reverbInput.gain.value = 1.0;

    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this.createCathedralImpulse(ctx, 1.95);

    const reverbTone = ctx.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.value = 3400;
    reverbTone.Q.value = 0.5;

    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = 0.34;

    this.reverbInput.connect(this.reverbNode);
    this.reverbNode.connect(reverbTone);
    reverbTone.connect(this.reverbReturn);
    this.reverbReturn.connect(this.masterGain);

    this.getSaturationCurve();
  }

  private createCathedralImpulse(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 2.75);
        const raw = (Math.random() * 2 - 1) * env;
        // Progressive low-pass damping across tail so stone reflections feel warm and cavernous
        const damp = 0.22 + (1 - t) * 0.45;
        lp = lp + damp * (raw - lp);
        data[i] = lp * 0.62;
      }

      // Add discrete early cathedral wall reflections (18ms - 95ms)
      const earlyTaps = [0.018, 0.031, 0.049, 0.068, 0.091];
      earlyTaps.forEach((tapSec, idx) => {
        const offset = Math.floor((tapSec + ch * 0.0045) * sampleRate);
        if (offset < length) {
          data[offset] += (idx % 2 === 0 ? 1 : -1) * (0.28 / (idx + 1));
        }
      });
    }

    return impulse;
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 3;

    // 1. Deep brown/red noise for heavy monolith sub-rumble
    const brown = ctx.createBuffer(1, len, sampleRate);
    const brownData = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.035 * white) / 1.035;
      brownData[i] = clamp(last * 3.8, -1, 1);
    }
    this.brownBuffer = brown;

    // 2. Granular stone-grit noise (pinkish + subtle irregular mineral micro-spikes)
    const grit = ctx.createBuffer(1, len, sampleRate);
    const gritData = grit.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      let sample = (b0 + b1 + b2 + w * 0.19) * 1.45;
      // Occasional micro-grain catch as stone pedestal drags over marble seams
      if (Math.random() < 0.0045) {
        sample += (Math.random() * 2 - 1) * 0.72;
      }
      gritData[i] = clamp(sample, -1, 1);
    }
    this.gritBuffer = grit;

    // 3. Crisp broadband white noise for sharp fracture cracks & marble sparks
    const crisp = ctx.createBuffer(1, Math.floor(sampleRate * 1.5), sampleRate);
    const crispData = crisp.getChannelData(0);
    for (let i = 0; i < crispData.length; i++) {
      crispData[i] = Math.random() * 2 - 1;
    }
    this.crispBuffer = crisp;

    // 4. Sparse micro-fracture & stone-grain crackle buffer (stick-slip & splinter cloud)
    const crackle = ctx.createBuffer(1, Math.floor(sampleRate * 2.0), sampleRate);
    const crackleData = crackle.getChannelData(0);
    for (let i = 0; i < crackleData.length; i++) {
      const r = Math.random();
      if (r < 0.0085) {
        const amp = Math.pow(Math.random(), 0.55);
        crackleData[i] = (Math.random() < 0.5 ? -1 : 1) * amp;
        // Brief micro-tail across 3-6 samples to simulate brittle crystal cleavage
        const tailLen = 2 + Math.floor(Math.random() * 5);
        for (let k = 1; k < tailLen && i + k < crackleData.length; k++) {
          crackleData[i + k] += crackleData[i] * Math.pow(0.46, k) * (Math.random() * 0.7 + 0.3);
        }
      }
    }
    this.crackleBuffer = crackle;
  }

  private createPanner(ctx: AudioContext, pan: number): StereoPannerNode {
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -0.8, 0.8);
    return panner;
  }

  private connectOutput(
    node: AudioNode,
    pan: number,
    reverbAmount: number,
    cleanupSource?: AudioScheduledSourceNode
  ): { panner: StereoPannerNode; revSend: GainNode | null } | null {
    if (!this.ctx || !this.masterGain) return null;
    const surface = this.getSurfaceProfile();
    const panner = this.createPanner(this.ctx, pan);
    node.connect(panner);
    panner.connect(this.masterGain);

    let revSend: GainNode | null = null;
    const scaledReverb = clamp(reverbAmount * surface.reverbSendScale, 0, 0.92);
    if (this.reverbInput && scaledReverb > 0.001) {
      revSend = this.ctx.createGain();
      revSend.gain.value = scaledReverb;
      panner.connect(revSend);
      revSend.connect(this.reverbInput);
    }

    if (cleanupSource) {
      cleanupSource.onended = () => {
        try {
          node.disconnect();
          panner.disconnect();
          if (revSend) revSend.disconnect();
        } catch {
          // ignore already-disconnected nodes
        }
      };
    }

    return { panner, revSend };
  }

  public stopAllGrinds(): void {
    const handles = Array.from(this.activeGrinds);
    for (const h of handles) {
      h.stop({ settle: false });
    }
    this.activeGrinds.clear();
  }

  /**
   * Starts a continuous, velocity-modulated stone-on-stone friction synthesis graph
   * with aperiodic stick-slip modulation, board-material formants, kinetic scrape chirp,
   * and distance-based marble tile seam crossings.
   */
  public startStoneGrind(options: StoneGrindOptions = {}): StoneGrindHandle {
    const noop: StoneGrindHandle = {
      update: () => {},
      stop: () => {},
    };

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.brownBuffer || !this.gritBuffer) {
      return noop;
    }

    const profile = getPieceProfile(options.pieceType);
    const surface = this.getSurfaceProfile();
    const pitchMul = options.pitchOffset ?? 1;
    const intensity = clamp(options.intensity ?? 1, 0.25, 1.4);
    const initialPan = clamp(options.pan ?? 0, -0.75, 0.75);
    const now = ctx.currentTime;

    const baseRumbleFreq = profile.rumbleFreq * surface.rumbleScale * pitchMul;
    const baseGritFreq = profile.gritFreq * surface.gritScale * pitchMul;

    const panner = this.createPanner(ctx, initialPan);
    const grindBus = ctx.createGain();
    grindBus.gain.setValueAtTime(0.0001, now);
    grindBus.gain.linearRampToValueAtTime(0.32 * profile.weight * intensity, now + 0.055);

    grindBus.connect(panner);
    panner.connect(this.masterGain);

    let revSend: GainNode | null = null;
    if (this.reverbInput) {
      revSend = ctx.createGain();
      revSend.gain.value = clamp(0.24 * surface.reverbSendScale, 0, 0.6);
      panner.connect(revSend);
      revSend.connect(this.reverbInput);
    }

    // Layer 1: Low monolithic stone friction rumble
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.brownBuffer;
    rumbleSrc.loop = true;
    const rumbleOffset = Math.random() * 2.2;

    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'bandpass';
    rumbleFilter.frequency.setValueAtTime(baseRumbleFreq, now);
    rumbleFilter.Q.value = 1.7;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.95, now);

    // Dual incommensurate stick-slip LFOs so pedestal catch-and-release feels organic, never cyclic
    const wobbleOscA = ctx.createOscillator();
    wobbleOscA.type = 'triangle';
    wobbleOscA.frequency.setValueAtTime(5.1 + Math.random() * 2.6, now);
    const wobbleDepthA = ctx.createGain();
    wobbleDepthA.gain.value = 0.16;

    const wobbleOscB = ctx.createOscillator();
    wobbleOscB.type = 'sine';
    wobbleOscB.frequency.setValueAtTime(11.3 + Math.random() * 4.1, now);
    const wobbleDepthB = ctx.createGain();
    wobbleDepthB.gain.value = 0.11;

    wobbleOscA.connect(wobbleDepthA);
    wobbleDepthA.connect(rumbleGain.gain);
    wobbleOscB.connect(wobbleDepthB);
    wobbleDepthB.connect(rumbleGain.gain);

    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(grindBus);

    // Layer 2: Coarse mineral grinding scrape (dual resonant stone formants + material waveshaper)
    const gritSrc = ctx.createBufferSource();
    gritSrc.buffer = this.gritBuffer;
    gritSrc.loop = true;
    const gritOffset = Math.random() * 2.2;

    const gritBandA = ctx.createBiquadFilter();
    gritBandA.type = 'bandpass';
    gritBandA.frequency.setValueAtTime(baseGritFreq, now);
    gritBandA.Q.value = 2.5;

    const gritBandB = ctx.createBiquadFilter();
    gritBandB.type = 'bandpass';
    gritBandB.frequency.setValueAtTime(baseGritFreq * 1.94, now);
    gritBandB.Q.value = 3.2;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getSaturationCurve();

    const gritGain = ctx.createGain();
    gritGain.gain.setValueAtTime(0.42, now);

    gritSrc.connect(gritBandA);
    gritSrc.connect(gritBandB);
    gritBandA.connect(shaper);
    gritBandB.connect(shaper);
    shaper.connect(gritGain);
    gritGain.connect(grindBus);

    // Layer 3: Fine marble dust / crystalline kinetic scrape (shifts brighter with speed)
    const dustFilter = ctx.createBiquadFilter();
    dustFilter.type = 'bandpass';
    dustFilter.frequency.setValueAtTime(2450 * surface.gritScale * pitchMul, now);
    dustFilter.Q.value = 2.0;

    const dustGain = ctx.createGain();
    dustGain.gain.setValueAtTime(0.08 * surface.dustGainScale, now);

    gritSrc.connect(dustFilter);
    dustFilter.connect(dustGain);
    dustGain.connect(grindBus);

    // Layer 4: Aperiodic mineral micro-catch crackle (subtle stone teeth sliding over polished grain)
    let crackleSrc: AudioBufferSourceNode | null = null;
    let crackleFilter: BiquadFilterNode | null = null;
    let crackleGain: GainNode | null = null;
    if (this.crackleBuffer) {
      crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = this.crackleBuffer;
      crackleSrc.loop = true;

      crackleFilter = ctx.createBiquadFilter();
      crackleFilter.type = 'bandpass';
      crackleFilter.frequency.setValueAtTime(1650 * surface.gritScale * pitchMul, now);
      crackleFilter.Q.value = 2.2;

      crackleGain = ctx.createGain();
      crackleGain.gain.setValueAtTime(0.06, now);

      crackleSrc.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(grindBus);
      crackleSrc.start(now, Math.random() * 1.4);
    }

    rumbleSrc.start(now, rumbleOffset);
    gritSrc.start(now, gritOffset);
    wobbleOscA.start(now);
    wobbleOscB.start(now);

    let stopped = false;
    let lastPan = initialPan;
    let seamTravelAccum = 0;

    const handle: StoneGrindHandle = {
      update: (speedNorm: number, pan?: number, dt?: number) => {
        if (stopped || !this.ctx || !this.enabled) return;
        const t = this.ctx.currentTime;
        const spd = clamp(speedNorm, 0, 1.5);
        const activeLevel = 0.06 + Math.pow(spd, 0.78) * 0.45;
        grindBus.gain.setTargetAtTime(activeLevel * profile.weight * intensity, t, 0.032);
        rumbleFilter.frequency.setTargetAtTime(baseRumbleFreq * (0.82 + spd * 0.44), t, 0.04);
        gritBandA.frequency.setTargetAtTime(baseGritFreq * (0.84 + spd * 0.38), t, 0.04);
        gritBandB.frequency.setTargetAtTime(baseGritFreq * 1.94 * (0.88 + spd * 0.36), t, 0.04);
        dustFilter.frequency.setTargetAtTime(
          2150 * surface.gritScale * pitchMul * (0.88 + spd * 0.38),
          t,
          0.04
        );
        dustGain.gain.setTargetAtTime(
          (0.025 + Math.pow(spd, 1.25) * 0.14) * surface.dustGainScale,
          t,
          0.035
        );
        if (crackleGain && crackleFilter) {
          crackleGain.gain.setTargetAtTime(0.02 + Math.pow(spd, 1.15) * 0.13, t, 0.035);
          crackleFilter.frequency.setTargetAtTime(
            (1300 + spd * 950) * surface.gritScale * pitchMul,
            t,
            0.04
          );
        }
        wobbleOscA.frequency.setTargetAtTime(4.2 + spd * 6.8, t, 0.05);
        wobbleOscB.frequency.setTargetAtTime(9.8 + spd * 11.4, t, 0.05);

        if (typeof pan === 'number' && Number.isFinite(pan)) {
          lastPan = clamp(pan, -0.75, 0.75);
          panner.pan.setTargetAtTime(lastPan, t, 0.04);
        }

        // Accumulate normalized tile travel distance and trigger subtle marble-seam catches
        if (typeof dt === 'number' && dt > 0 && spd > 0.14) {
          seamTravelAccum += spd * dt;
          if (seamTravelAccum >= 0.42) {
            seamTravelAccum -= 0.42;
            this.playSeamTick(options.pieceType, lastPan, spd);
          }
        }
      },
      stop: (stopOpts?: { settle?: boolean; settleIntensity?: number; pan?: number }) => {
        if (stopped) return;
        stopped = true;
        this.activeGrinds.delete(handle);

        const t = ctx.currentTime;
        const cleanupDelay = 0.1;

        rumbleSrc.onended = () => {
          try {
            grindBus.disconnect();
            panner.disconnect();
            if (revSend) revSend.disconnect();
            rumbleFilter.disconnect();
            rumbleGain.disconnect();
            gritBandA.disconnect();
            gritBandB.disconnect();
            shaper.disconnect();
            gritGain.disconnect();
            dustFilter.disconnect();
            dustGain.disconnect();
            wobbleDepthA.disconnect();
            wobbleDepthB.disconnect();
            if (crackleFilter) crackleFilter.disconnect();
            if (crackleGain) crackleGain.disconnect();
          } catch {
            // ignore already-disconnected nodes
          }
        };

        try {
          grindBus.gain.cancelScheduledValues(t);
          grindBus.gain.setValueAtTime(Math.max(0.0001, grindBus.gain.value), t);
          grindBus.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

          rumbleSrc.stop(t + cleanupDelay);
          gritSrc.stop(t + cleanupDelay);
          wobbleOscA.stop(t + cleanupDelay);
          wobbleOscB.stop(t + cleanupDelay);
          if (crackleSrc) crackleSrc.stop(t + cleanupDelay);
        } catch {
          // ignore already-stopped nodes
        }

        if (stopOpts?.settle) {
          const finalPan = typeof stopOpts.pan === 'number' ? stopOpts.pan : lastPan;
          this.playStoneSettle(options.pieceType, finalPan, stopOpts.settleIntensity ?? 0.9);
        }
      },
    };

    this.activeGrinds.add(handle);
    return handle;
  }

  /**
   * Subtle tactile stone pedestal tick when sliding across a carved tile seam.
   */
  public playSeamTick(pieceType?: string, pan = 0, speedNorm = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.crispBuffer) return;

    const profile = getPieceProfile(pieceType);
    const surface = this.getSurfaceProfile();
    const now = ctx.currentTime;
    const gainLevel = clamp(speedNorm, 0.15, 1.2) * 0.052 * profile.weight * surface.seamTickGain;

    const src = ctx.createBufferSource();
    src.buffer = this.crispBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = profile.modalBase * surface.modalScale * (1.05 + Math.random() * 0.25);
    bp.Q.value = surface.modalQ * 0.65;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    src.connect(bp);
    bp.connect(g);
    this.connectOutput(g, pan, 0.12, src);
    src.start(now, Math.random() * 0.6, 0.036);
  }

  /**
   * Heavy carved-stone pedestal settling / thud onto a marble tile.
   */
  public playStoneSettle(pieceType?: string, pan = 0, intensity = 0.9): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.crispBuffer) return;

    const profile = getPieceProfile(pieceType);
    const surface = this.getSurfaceProfile();
    const now = ctx.currentTime;
    const gainScale = clamp(intensity, 0.2, 1.4) * profile.weight;

    // 1. Damped stone pedestal low-end body thump
    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'triangle';
    const f0 = profile.thudFreq * surface.rumbleScale * 1.25;
    thudOsc.frequency.setValueAtTime(f0, now);
    thudOsc.frequency.exponentialRampToValueAtTime(f0 * 0.42, now + 0.13);

    const thudFilter = ctx.createBiquadFilter();
    thudFilter.type = 'lowpass';
    thudFilter.frequency.value = 265;

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.006);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    thudOsc.connect(thudFilter);
    thudFilter.connect(thudGain);
    this.connectOutput(thudGain, pan, 0.25, thudOsc);

    thudOsc.start(now);
    thudOsc.stop(now + 0.18);

    // 2. Crisp marble-on-marble contact knock
    const knockSrc = ctx.createBufferSource();
    knockSrc.buffer = this.crispBuffer;
    const knockBand = ctx.createBiquadFilter();
    knockBand.type = 'bandpass';
    knockBand.frequency.value = profile.modalBase * surface.modalScale * 0.92;
    knockBand.Q.value = Math.max(3.2, surface.modalQ * 0.55);

    const knockGain = ctx.createGain();
    knockGain.gain.setValueAtTime(0.0001, now);
    knockGain.gain.linearRampToValueAtTime(0.16 * gainScale, now + 0.003);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    knockSrc.connect(knockBand);
    knockBand.connect(knockGain);
    this.connectOutput(knockGain, pan, 0.18, knockSrc);

    knockSrc.start(now, Math.random() * 0.5, 0.07);
  }

  /**
   * Stone Knight/Rook leap push-off scrape + resonant vault lift.
   */
  public playKnightPushOff(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.gritBuffer) return;
    const surface = this.getSurfaceProfile();
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.gritBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280 * surface.gritScale, now);
    bp.frequency.exponentialRampToValueAtTime(640 * surface.gritScale, now + 0.14);
    bp.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    src.connect(bp);
    bp.connect(gain);
    this.connectOutput(gain, pan, 0.28, src);

    src.start(now, Math.random() * 1.4, 0.2);
  }

  /**
   * Weapon-on-stone contact strike right before the defending statue explodes.
   */
  public playStrikeContact(attackerType?: string, victimType?: string, pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.crispBuffer) return;

    const atkProf = getPieceProfile(attackerType);
    const vicProf = getPieceProfile(victimType);
    const surface = this.getSurfaceProfile();
    const now = ctx.currentTime;
    const weight = (atkProf.weight + vicProf.weight) * 0.5;

    // 1. Sharp stone-cleave impact crack
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = this.crispBuffer;
    const crackBp = ctx.createBiquadFilter();
    crackBp.type = 'bandpass';
    crackBp.frequency.setValueAtTime(1750 * surface.crackBrightScale, now);
    crackBp.frequency.exponentialRampToValueAtTime(520 * surface.crackBrightScale, now + 0.09);
    crackBp.Q.value = 1.3;

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.0001, now);
    crackGain.gain.linearRampToValueAtTime(0.42 * weight, now + 0.003);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    crackSrc.connect(crackBp);
    crackBp.connect(crackGain);
    this.connectOutput(crackGain, pan, 0.32, crackSrc);
    crackSrc.start(now, Math.random() * 0.4, 0.13);

    // 2. Heavy physical clash body punch
    const punchOsc = ctx.createOscillator();
    punchOsc.type = 'sine';
    punchOsc.frequency.setValueAtTime(165 * surface.rumbleScale, now);
    punchOsc.frequency.exponentialRampToValueAtTime(52 * surface.rumbleScale, now + 0.12);

    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(0.0001, now);
    punchGain.gain.linearRampToValueAtTime(0.38 * weight, now + 0.004);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    punchOsc.connect(punchGain);
    this.connectOutput(punchGain, pan, 0.28, punchOsc);
    punchOsc.start(now);
    punchOsc.stop(now + 0.16);

    // 3. Impulse-excited stone/blade modal ring
    const ringFreqs = [
      vicProf.modalBase * surface.modalScale * 0.85,
      vicProf.modalBase * surface.modalScale * 1.48,
    ];
    ringFreqs.forEach((freq, idx) => {
      const exc = ctx.createBufferSource();
      exc.buffer = this.crispBuffer;
      const res = ctx.createBiquadFilter();
      res.type = 'bandpass';
      res.frequency.value = freq;
      res.Q.value = surface.modalQ;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.32 : 0.22) * weight, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11 + idx * 0.03);

      exc.connect(res);
      res.connect(g);
      this.connectOutput(g, pan, 0.35, exc);
      exc.start(now, Math.random() * 0.4, 0.16 + idx * 0.03);
    });
  }

  /**
   * Monumental stone statue shatter explosion: seismic fracture boom, staggered rock
   * cleave cracks, impulse-excited modal stone resonators, micro-fracture splinter cloud,
   * and cascading marble shard clatter.
   */
  public playStoneShatter(victimType?: string, pan = 0, intensity = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.crispBuffer || !this.gritBuffer || !this.brownBuffer) return;

    const profile = getPieceProfile(victimType);
    const surface = this.getSurfaceProfile();
    const now = ctx.currentTime;
    const scale = clamp(intensity, 0.4, 1.4) * (0.85 + profile.weight * 0.25);

    // Layer A: Seismic Cathedral Fracture Boom
    const boomOsc = ctx.createOscillator();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime((128 * surface.rumbleScale) / Math.sqrt(profile.weight), now);
    boomOsc.frequency.exponentialRampToValueAtTime(34 * surface.rumbleScale, now + 0.36);

    const boomShaper = ctx.createWaveShaper();
    boomShaper.curve = this.getSaturationCurve();

    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.0001, now);
    boomGain.gain.linearRampToValueAtTime(0.56 * scale, now + 0.008);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    boomOsc.connect(boomShaper);
    boomShaper.connect(boomGain);
    this.connectOutput(boomGain, pan, 0.58, boomOsc);
    boomOsc.start(now);
    boomOsc.stop(now + 0.45);

    // Layer B: Multi-stage Rock Fracture Cracks (staggered 0ms, 17ms, 38ms for organic splitting)
    const crackLayers = [
      { delay: 0, freq: 2400 * surface.crackBrightScale, endFreq: 680 * surface.crackBrightScale, q: 0.9, dur: 0.22, gain: 0.52 },
      { delay: 0.017, freq: 1320 * surface.crackBrightScale, endFreq: 420 * surface.crackBrightScale, q: 1.4, dur: 0.28, gain: 0.44 },
      { delay: 0.038, freq: 3400 * surface.crackBrightScale, endFreq: 1150 * surface.crackBrightScale, q: 1.6, dur: 0.19, gain: 0.34 },
    ];
    for (const layer of crackLayers) {
      const t0 = now + layer.delay;
      const src = ctx.createBufferSource();
      src.buffer = this.crispBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(layer.freq, t0);
      bp.frequency.exponentialRampToValueAtTime(layer.endFreq, t0 + layer.dur);
      bp.Q.value = layer.q;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(layer.gain * scale, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + layer.dur);

      src.connect(bp);
      bp.connect(g);
      this.connectOutput(g, clamp(pan + (Math.random() - 0.5) * 0.14, -0.78, 0.78), 0.48, src);
      src.start(t0, Math.random() * 0.5, layer.dur + 0.03);
    }

    // Layer C: Low Rubble Rumble Tail (falling heavy chunks & stone dust roar)
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.gritBuffer;

    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.setValueAtTime(520 * surface.rumbleScale, now);
    rumbleLp.frequency.exponentialRampToValueAtTime(155 * surface.rumbleScale, now + 0.65);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.0001, now);
    rumbleGain.gain.linearRampToValueAtTime(0.36 * scale, now + 0.025);
    rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);

    rumbleSrc.connect(rumbleLp);
    rumbleLp.connect(rumbleGain);
    this.connectOutput(rumbleGain, pan, 0.52, rumbleSrc);
    rumbleSrc.start(now, Math.random() * 1.2, 0.72);

    // Layer D: Impulse-Excited Carved Stone Modal Resonator Bank (true inharmonic mineral ring)
    const modalRatios = [0.76, 1.13, 1.67, 2.38, 3.11];
    modalRatios.forEach((ratio, idx) => {
      const t0 = now + idx * 0.008;
      const exc = ctx.createBufferSource();
      exc.buffer = this.crispBuffer;

      const resonator = ctx.createBiquadFilter();
      resonator.type = 'bandpass';
      const f = profile.modalBase * surface.modalScale * ratio * (0.94 + Math.random() * 0.12);
      resonator.frequency.value = f;
      resonator.Q.value = surface.modalQ * (0.9 + idx * 0.18);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime((0.36 / (1 + idx * 0.36)) * scale, t0 + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14 + idx * 0.032);

      exc.connect(resonator);
      resonator.connect(g);
      this.connectOutput(g, clamp(pan + (Math.random() - 0.5) * 0.28, -0.78, 0.78), 0.44, exc);
      exc.start(t0, Math.random() * 0.45, 0.22 + idx * 0.04);
    });

    // Layer E: Expanding Micro-Fracture Splinter Cloud (fine stone grit bursting outward)
    if (this.crackleBuffer) {
      const cloudSrc = ctx.createBufferSource();
      cloudSrc.buffer = this.crackleBuffer;

      const cloudBp = ctx.createBiquadFilter();
      cloudBp.type = 'bandpass';
      cloudBp.frequency.setValueAtTime(2800 * surface.crackBrightScale, now + 0.04);
      cloudBp.frequency.exponentialRampToValueAtTime(1450 * surface.crackBrightScale, now + 0.36);
      cloudBp.Q.value = 1.6;

      const cloudGain = ctx.createGain();
      cloudGain.gain.setValueAtTime(0.0001, now + 0.04);
      cloudGain.gain.linearRampToValueAtTime(0.32 * scale, now + 0.068);
      cloudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

      cloudSrc.connect(cloudBp);
      cloudBp.connect(cloudGain);
      this.connectOutput(cloudGain, pan, 0.46, cloudSrc);
      cloudSrc.start(now + 0.04, Math.random() * 0.9, 0.36);
    }

    // Layer F: Cascading Stone Shards Clattering Across the Marble Board
    const shardCount = 15;
    for (let i = 0; i < shardCount; i++) {
      // Quadratic spacing so shards burst fast initially then taper into scattered late bounces
      const frac = i / shardCount;
      const delay = 0.085 + Math.pow(frac, 1.45) * 0.95 + Math.random() * 0.06;
      const shardPan = clamp(pan + (Math.random() - 0.5) * 0.56, -0.78, 0.78);
      const shardGain = (0.155 - frac * 0.095) * (0.65 + Math.random() * 0.65) * scale;
      const shardFreq = (1150 + Math.random() * 3100) * surface.shardFreqScale;
      this.scheduleStoneClink(
        now + delay,
        shardFreq,
        shardGain,
        shardPan,
        0.03 + Math.random() * 0.036
      );
    }
  }

  private scheduleStoneClink(
    startTime: number,
    freq: number,
    gainLevel: number,
    pan: number,
    duration: number
  ): void {
    if (!this.ctx || !this.crispBuffer || gainLevel <= 0.003) return;
    const ctx = this.ctx;
    const surface = this.getSurfaceProfile();

    const src = ctx.createBufferSource();
    src.buffer = this.crispBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = surface.shardQ + Math.random() * 3.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainLevel, startTime + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(bp);
    bp.connect(g);
    this.connectOutput(g, pan, 0.3, src);

    src.start(startTime, Math.random() * 0.8, duration + 0.015);
  }

  /**
   * Real-time physics-synced micro clink when flying 3D debris hits the board or bounces off a statue.
   */
  public playDebrisBounce(pan = 0, impactSpeed = 1.0): void {
    if (!this.enabled) return;
    const nowWall = performance.now();
    if (nowWall - this.lastDebrisClinkMs < 46) return;
    this.lastDebrisClinkMs = nowWall;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const surface = this.getSurfaceProfile();
    const speedNorm = clamp(impactSpeed / 3.2, 0.15, 1.0);
    const freq = (1450 + Math.random() * 2900) * surface.shardFreqScale;
    this.scheduleStoneClink(
      ctx.currentTime,
      freq,
      0.085 * speedNorm,
      clamp(pan, -0.75, 0.75),
      0.028 + Math.random() * 0.025
    );
  }

  /**
   * Deep stone pedestal creak / rumble as the checkmated King begins to topple.
   */
  public playKingFallStagger(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.brownBuffer || !this.gritBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.gritBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(110, now);
    bp.frequency.linearRampToValueAtTime(220, now + 0.35);
    bp.frequency.exponentialRampToValueAtTime(85, now + 0.78);
    bp.Q.value = 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);

    src.connect(bp);
    bp.connect(g);
    this.connectOutput(g, pan, 0.42, src);
    src.start(now, Math.random() * 1.2, 0.86);
  }

  /**
   * Monumental stone crash when the checkmated King hits the marble altar.
   */
  public playKingFallCrash(pan = 0): void {
    this.playStoneShatter('king', pan, 1.28);
  }

  /**
   * Subtle carved-marble tap when selecting a chess piece.
   */
  public playStoneSelect(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.crispBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.crispBuffer;

    const surface = this.getSurfaceProfile();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1480 * surface.modalScale;
    bp.Q.value = Math.max(4.0, surface.modalQ * 0.65);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    src.connect(bp);
    bp.connect(g);
    this.connectOutput(g, pan, 0.14, src);
    src.start(now, Math.random() * 0.6, 0.045);
  }

  /**
   * Gentle reverse stone shift sound when rolling back a move with Undo.
   */
  public playStoneUndo(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.gritBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.gritBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.exponentialRampToValueAtTime(250, now + 0.16);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    src.connect(bp);
    bp.connect(g);
    this.connectOutput(g, 0, 0.22, src);
    src.start(now, Math.random() * 1.4, 0.2);

    this.playStoneSettle('bishop', 0, 0.55);
  }

  /**
   * Ethereal gothic rune resonance chime when the Sanctum Oracle hint is summoned.
   */
  public playRuneChime(isCapture = false, pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Ancient Sanctum sub-drone (cathedral stone vibration)
    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'triangle';
    droneOsc.frequency.setValueAtTime(isCapture ? 110 : 132, now);

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 220;

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, now);
    droneGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    droneOsc.connect(droneFilter);
    droneFilter.connect(droneGain);
    this.connectOutput(droneGain, pan, 0.45, droneOsc);
    droneOsc.start(now);
    droneOsc.stop(now + 0.7);

    // 2. Multi-tier Harmonic Crystal Bells
    const freqs = isCapture
      ? [440, 622, 880, 1244] // Diminished/judgment intervals
      : [528, 792, 1056, 1584]; // Sacred solfeggio fifths & octaves

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const t0 = now + idx * 0.016;
      osc.frequency.setValueAtTime(freq, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime((0.18 / (1 + idx * 0.45)), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72 - idx * 0.08);

      osc.connect(g);
      this.connectOutput(g, pan + (idx % 2 === 0 ? -0.12 : 0.12), 0.55, osc);
      osc.start(t0);
      osc.stop(t0 + 0.85);
    });

    // 3. Ethereal High Shimmer Ping
    if (this.crispBuffer) {
      const pingSrc = ctx.createBufferSource();
      pingSrc.buffer = this.crispBuffer;

      const pingFilter = ctx.createBiquadFilter();
      pingFilter.type = 'bandpass';
      pingFilter.frequency.value = isCapture ? 4200 : 3600;
      pingFilter.Q.value = 6.5;

      const pingGain = ctx.createGain();
      pingGain.gain.setValueAtTime(0.0001, now);
      pingGain.gain.linearRampToValueAtTime(0.09, now + 0.008);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      pingSrc.connect(pingFilter);
      pingFilter.connect(pingGain);
      this.connectOutput(pingGain, pan, 0.4, pingSrc);
      pingSrc.start(now, Math.random() * 0.5, 0.35);
    }
  }
}

export const stoneAudioEngine = new StoneAudioEngine();
