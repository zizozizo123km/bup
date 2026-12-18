import { computeRmsEnvelope } from '../scene/songs';
import type { PerformanceStyle } from '../scene/types';

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Plays real Gemini TTS singing WAV audio through Web Audio with an AnalyserNode
 * for accurate real-time 3D jaw/lip-sync animation, plus optional concert backing chords.
 */
export class ProceduralStageAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private bufferSource: AudioBufferSourceNode | null = null;
  private activeBuffer: AudioBuffer | null = null;
  private chordTimer: number | null = null;
  private stepIdx = 0;
  private backingEnabled = false;
  private currentStyle: PerformanceStyle = 'soul';

  private isVocalPlaying = false;
  private vocalStartCtxTime = 0;
  private vocalPauseOffset = 0;
  private smoothedEnv = 0;
  private onEndedCallback: (() => void) | null = null;

  private readonly progressions: Record<PerformanceStyle, number[][]> = {
    soul: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [164.81, 196.0, 246.94, 293.66], // Em7
    ],
    rock: [
      [164.81, 246.94, 329.63], // E5
      [130.81, 196.0, 261.63], // C5
      [146.83, 220.0, 293.66], // D5
      [196.0, 293.66, 392.0], // G5
    ],
    acoustic: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [146.83, 220.0, 293.66, 369.99], // Dmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
  };

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.35;
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setOnVocalEnded(cb: (() => void) | null): void {
    this.onEndedCallback = cb;
  }

  public setStyle(style: PerformanceStyle): void {
    this.currentStyle = style;
  }

  public setBackingEnabled(next: boolean, style: PerformanceStyle): void {
    this.currentStyle = style;
    if (next === this.backingEnabled) return;
    this.backingEnabled = next;
    if (next) {
      const ctx = this.ensureContext();
      if (ctx && this.chordTimer === null) {
        this.triggerChord();
        this.chordTimer = window.setInterval(() => this.triggerChord(), 1550);
      }
    } else {
      this.stopChords();
    }
  }

  /**
   * Loads and starts playing a real Gemini TTS WAV audio clip from base64.
   */
  public async playVocalBase64(audioBase64: string, style: PerformanceStyle): Promise<number> {
    this.currentStyle = style;
    const ctx = this.ensureContext();
    if (!ctx) {
      throw new Error('Web Audio is not available in this browser.');
    }

    this.stopVocal();
    const arrayBuffer = base64ToArrayBuffer(audioBase64);
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    this.activeBuffer = decoded;
    this.vocalPauseOffset = 0;
    this.startBufferAt(0);
    return decoded.duration;
  }

  private startBufferAt(offsetSeconds: number): void {
    if (!this.ctx || !this.activeBuffer || !this.analyser || !this.masterGain) return;

    this.disconnectSource();
    const source = this.ctx.createBufferSource();
    source.buffer = this.activeBuffer;

    // Slight vocal gain boost so TTS voice cuts cleanly above backing chords
    const vocalGain = this.ctx.createGain();
    vocalGain.gain.value = 1.15;

    source.connect(vocalGain);
    vocalGain.connect(this.analyser);
    this.analyser.connect(this.masterGain);

    this.bufferSource = source;
    this.vocalStartCtxTime = this.ctx.currentTime - offsetSeconds;
    this.isVocalPlaying = true;

    source.onended = () => {
      // Only treat as natural completion if this source is still the active one
      if (this.bufferSource === source && this.isVocalPlaying) {
        this.isVocalPlaying = false;
        this.vocalPauseOffset = 0;
        this.smoothedEnv = 0;
        this.bufferSource = null;
        this.onEndedCallback?.();
      }
    };

    source.start(0, Math.max(0, offsetSeconds));
  }

  public pauseVocal(): void {
    if (!this.isVocalPlaying || !this.ctx) return;
    this.vocalPauseOffset = Math.max(0, this.ctx.currentTime - this.vocalStartCtxTime);
    this.isVocalPlaying = false;
    this.disconnectSource();
    this.smoothedEnv = 0;
  }

  public resumeVocal(): boolean {
    if (this.isVocalPlaying || !this.activeBuffer) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const offset =
      this.vocalPauseOffset >= this.activeBuffer.duration - 0.05 ? 0 : this.vocalPauseOffset;
    this.startBufferAt(offset);
    return true;
  }

  public replayVocal(): boolean {
    if (!this.activeBuffer) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.vocalPauseOffset = 0;
    this.startBufferAt(0);
    return true;
  }

  public stopVocal(): void {
    this.isVocalPlaying = false;
    this.vocalPauseOffset = 0;
    this.smoothedEnv = 0;
    this.disconnectSource();
  }

  public hasVocalTrack(): boolean {
    return this.activeBuffer !== null;
  }

  public isSingingLive(): boolean {
    return this.isVocalPlaying;
  }

  public getProgress(): { elapsed: number; duration: number; ratio: number } {
    if (!this.activeBuffer || !this.ctx) {
      return { elapsed: 0, duration: 0, ratio: 0 };
    }
    const duration = this.activeBuffer.duration || 1;
    const elapsed = this.isVocalPlaying
      ? Math.min(duration, Math.max(0, this.ctx.currentTime - this.vocalStartCtxTime))
      : Math.min(duration, this.vocalPauseOffset);
    return { elapsed, duration, ratio: Math.min(1, elapsed / duration) };
  }

  /**
   * Returns a live smoothed amplitude envelope in [0, 1] while Gemini TTS audio plays,
   * or null when no live vocal clip is actively playing.
   */
  public sampleVocalEnvelope(): number | null {
    if (!this.isVocalPlaying || !this.analyser || !this.timeData) {
      return null;
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    const raw = computeRmsEnvelope(this.timeData, 5.4);
    // Crisp attack on consonants/vowels, fast release so lips close cleanly on pauses
    const alpha = raw > this.smoothedEnv ? 0.58 : 0.32;
    this.smoothedEnv += (raw - this.smoothedEnv) * alpha;
    return this.smoothedEnv;
  }

  private disconnectSource(): void {
    if (this.bufferSource) {
      try {
        this.bufferSource.onended = null;
        this.bufferSource.stop();
        this.bufferSource.disconnect();
      } catch {
        // Already stopped
      }
      this.bufferSource = null;
    }
  }

  private triggerChord(): void {
    if (!this.backingEnabled || !this.ctx || !this.masterGain) return;
    const chords = this.progressions[this.currentStyle];
    const chord = chords[this.stepIdx % chords.length];
    this.stepIdx += 1;

    const now = this.ctx.currentTime;
    const chordPeak = this.isVocalPlaying ? 0.022 : 0.038;
    chord.forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.currentStyle === 'rock' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(chordPeak, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  private stopChords(): void {
    if (this.chordTimer !== null) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
  }

  public dispose(): void {
    this.stopChords();
    this.stopVocal();
    try {
      void this.ctx?.close();
    } catch {
      // Ignore audio teardown errors
    }
    this.ctx = null;
  }
}
