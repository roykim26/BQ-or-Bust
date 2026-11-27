import type { ObstacleKind, PickupKind } from './layout';

const MUTE_KEY = 'bqb:muted';
const MASTER_VOLUME = 0.75;

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdIntensity = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = readMuted();
  private paused = false;
  private resumeBound = false;
  private plays = 0;

  getStats(): { state: string; plays: number } {
    return { state: this.context?.state ?? 'none', plays: this.plays };
  }

  unlock(): void {
    const context = this.ensureContext();
    if (!context) return;
    if (context.state !== 'running') {
      void context.resume().catch(() => undefined);
    }
    this.bindResume();
    this.applyGain();
  }

  private bindResume(): void {
    if (this.resumeBound) return;
    this.resumeBound = true;
    const resume = () => {
      const context = this.context;
      if (!context) return;
      if (context.state !== 'running') {
        void context.resume().catch(() => undefined);
      }
      this.applyGain();
    };
    window.addEventListener('pointerdown', resume, { passive: true });
    window.addEventListener('keydown', resume);
  }

  playStart(): void {
    const context = this.ready();
    if (!context) return;
    this.tone(context, 'triangle', 392, 392, 0.12, 0.16);
    this.tone(context, 'triangle', 523, 523, 0.16, 0.16, 0.11);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Storage can be unavailable in private or restricted browsing modes.
    }
    this.applyGain();
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyGain();
  }

  /** Bullet-time / slow-motion low-pass on the master bus. */
  setSlowMo(on: boolean): void {
    if (!this.filter || !this.context) return;
    this.filter.frequency.setTargetAtTime(on ? 1200 : 20000, this.context.currentTime, 0.08);
  }

  /** Crowd ambience level, 0..1. Ramped so region transitions swell smoothly. */
  setCrowd(intensity: number): void {
    this.crowdIntensity = Math.max(0, Math.min(1, intensity));
    if (!this.crowdGain || !this.context) return;
    this.crowdGain.gain.setTargetAtTime(this.crowdIntensity * 0.035, this.context.currentTime, 0.4);
  }

  playHeartbeat(): void {
    const context = this.ready();
    if (!context) return;
    this.tone(context, 'sine', 88, 54, 0.18, 0.3);
    this.tone(context, 'sine', 70, 44, 0.2, 0.22, 0.22);
  }

  playFootstep(alternate: boolean): void {
    const context = this.ready();
    if (!context) return;
    this.noiseBurst(context, 0.04, 0.07, alternate ? 2200 : 1900);
    this.tone(context, 'triangle', alternate ? 190 : 170, 120, 0.06, 0.07);
  }

  playPickup(kind: PickupKind): void {
    const context = this.ready();
    if (!context) return;
    if (kind === 'water') {
      this.tone(context, 'sine', 880, 1320, 0.14, 0.16);
      this.tone(context, 'triangle', 1320, 1760, 0.12, 0.1, 0.05);
      this.noiseBurst(context, 0.08, 0.06, 2400, 0.02);
    } else {
      this.tone(context, 'triangle', 523, 1046, 0.16, 0.16);
      this.tone(context, 'triangle', 784, 1568, 0.14, 0.12, 0.06);
    }
  }

  playHit(kind: ObstacleKind): void {
    const context = this.ready();
    if (!context) return;
    this.noiseBurst(context, 0.18, 0.3, 500);
    this.tone(context, 'square', 240, 80, 0.22, 0.22);
    this.tone(context, 'sawtooth', 160, 60, 0.3, 0.12);
    if (kind === 'dog') {
      this.tone(context, 'square', 420, 240, 0.12, 0.1, 0.02);
    }
    if (kind === 'banana') {
      this.tone(context, 'sawtooth', 360, 130, 0.2, 0.1, 0.02);
    }
    if (kind === 'pace') {
      this.tone(context, 'triangle', 300, 200, 0.14, 0.08, 0.03);
    }
  }

  playShutter(): void {
    const context = this.ready();
    if (!context) return;
    this.noiseBurst(context, 0.035, 0.28, 4800);
    this.noiseBurst(context, 0.05, 0.2, 2600, 0.06);
    this.tone(context, 'square', 1400, 900, 0.03, 0.06);
  }

  playPorta(): void {
    this.playFlush();
  }

  playFlush(): void {
    const context = this.ready();
    if (!context) return;
    this.whoosh(context, 0.9, 0.2, 300, 1400);
    this.tone(context, 'sine', 220, 90, 0.5, 0.14);
    this.noiseBurst(context, 0.38, 0.12, 500);
  }

  playFinish(): void {
    const context = this.ready();
    if (!context) return;
    [523, 659, 784, 1046].forEach((frequency, index) => {
      this.tone(context, 'triangle', frequency, frequency, 0.2, 0.2, index * 0.09);
    });
    this.tone(context, 'triangle', 1046, 1318, 0.3, 0.16, 0.36);
    this.crowdSwell(context, 1.9, 0.14);
  }

  private ready(): AudioContext | null {
    if (this.muted || this.paused) return null;
    const context = this.context;
    if (!context || context.state !== 'running') return null;
    this.plays += 1;
    return context;
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    try {
      const ContextCtor =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!ContextCtor) return null;
      const context = new ContextCtor();
      const master = context.createGain();
      master.gain.value = this.muted || this.paused ? 0 : MASTER_VOLUME;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 20000;
      filter.Q.value = 0.3;
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.25;
      master.connect(filter);
      filter.connect(compressor);
      compressor.connect(context.destination);
      this.context = context;
      this.master = master;
      this.filter = filter;
      this.noiseBuffer = this.createNoiseBuffer(context, 0.25);
      this.startAmbience(context, master);
      this.applyGain();
      return context;
    } catch {
      return null;
    }
  }

  private startAmbience(context: AudioContext, master: GainNode): void {
    const buffer = this.createNoiseBuffer(context, 2);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = 'lowpass';
    band.frequency.value = 520;
    band.Q.value = 0.4;
    const gain = context.createGain();
    gain.gain.value = this.crowdIntensity * 0.035;
    source.connect(band);
    band.connect(gain);
    gain.connect(master);
    source.start();
    this.crowdGain = gain;
  }

  private createNoiseBuffer(context: AudioContext, seconds = 0.25): AudioBuffer {
    const buffer = context.createBuffer(
      1,
      Math.floor(context.sampleRate * seconds),
      context.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyGain(): void {
    if (!this.master || !this.context) return;
    const target = this.muted || this.paused ? 0 : MASTER_VOLUME;
    this.master.gain.setTargetAtTime(target, this.context.currentTime, 0.02);
  }

  private tone(
    context: AudioContext,
    type: OscillatorType,
    from: number,
    to: number,
    duration: number,
    volume: number,
    delay = 0,
  ): void {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master!);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  private noiseBurst(
    context: AudioContext,
    duration: number,
    volume: number,
    frequency: number,
    delay = 0,
  ): void {
    if (!this.noiseBuffer) return;
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.9;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  private whoosh(
    context: AudioContext,
    duration: number,
    volume: number,
    fromFrequency: number,
    toFrequency: number,
    delay = 0,
  ): void {
    if (!this.noiseBuffer) return;
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(fromFrequency, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, toFrequency), start + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    source.start(start);
    source.stop(start + duration + 0.05);
  }

  private crowdSwell(context: AudioContext, duration: number, volume: number): void {
    if (!this.noiseBuffer) return;
    const start = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    source.start(start);
    source.stop(start + duration + 0.05);
  }
}

export const audioEngine = new AudioEngine();

export function unlockAudio(): void {
  audioEngine.unlock();
}
