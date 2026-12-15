/**
 * DodgeTrainer — Procedural Web Audio SFX Engine
 * -----------------------------------------------------------------------------
 * 100% original synthesized sound effects built entirely from Web Audio API
 * oscillators, filtered noise, and gain envelopes. Zero external audio files.
 * Every entry point is a safe no-op when `AudioContext` is unavailable
 * (headless Node / jsdom) or when audio is muted.
 */

import type { GameEvent, GameEventType } from '../types/game';

type AudioContextCtor = typeof AudioContext;

interface SfxToneOptions {
  type?: OscillatorType;
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  gain: number;
  attack?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
  detune?: number;
}

interface SfxNoiseOptions {
  delay?: number;
  duration: number;
  gain: number;
  attack?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
}

export interface SfxEngineConfig {
  volume?: number;
  muted?: boolean;
}

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof globalThis === 'undefined') return null;
  const scope = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export class SfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.7;
  private muted = false;
  private unlocked = false;

  constructor(config?: SfxEngineConfig) {
    if (config) {
      this.setConfig(
        config.volume ?? this.volume,
        config.muted ?? this.muted,
      );
    }
  }

  /* ------------------------------ public API ------------------------------ */

  /** Create/resume the AudioContext. Call from a user gesture to satisfy autoplay. */
  unlock(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.unlocked = true;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const resumed = ctx.resume();
        if (resumed && typeof (resumed as Promise<void>).catch === 'function') {
          (resumed as Promise<void>).catch(() => {
            // Autoplay policy may reject until the next gesture; ignore.
          });
        }
      }
    } catch {
      // Audio must never break gameplay.
    }
  }

  /** Update master volume (0–1) and mute state. */
  setConfig(volume: number, muted: boolean): void {
    this.volume = clampVolume(volume, this.volume);
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      try {
        const target = this.muted ? 0 : this.volume;
        const gain = this.masterGain.gain;
        const now = this.ctx.currentTime ?? 0;
        if (typeof gain.setTargetAtTime === 'function') {
          gain.setTargetAtTime(target, now, 0.012);
        } else {
          gain.value = target;
        }
      } catch {
        // Ignore parameter update failures.
      }
    }
  }

  /** Play a single simulation event as an original synthesized cue. */
  playEvent(event: GameEvent): void {
    if (!event || this.muted || this.volume <= 0) return;
    try {
      const ctx = this.ctx ?? this.ensureContext();
      if (!ctx || ctx.state === 'closed') return;

      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const resumed = ctx.resume();
        if (resumed && typeof (resumed as Promise<void>).catch === 'function') {
          (resumed as Promise<void>).catch(() => {});
        }
      }
      this.synthesize(ctx, event.type);
    } catch {
      // Audio must never break gameplay.
    }
  }

  /** Play a batch of events emitted during a simulation tick. */
  playEvents(events: GameEvent[]): void {
    if (!Array.isArray(events)) return;
    for (const event of events) {
      if (event) this.playEvent(event);
    }
  }

  /* ------------------------------ internals ------------------------------ */

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state !== 'closed') {
      if (!this.masterGain) {
        try {
          const master = this.ctx.createGain();
          master.gain.value = this.muted ? 0 : this.volume;
          master.connect(this.ctx.destination);
          this.masterGain = master;
        } catch {
          return this.ctx;
        }
      }
      return this.ctx;
    }

    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      return ctx;
    } catch {
      this.ctx = null;
      this.masterGain = null;
      return null;
    }
  }

  private tone(ctx: AudioContext, opts: SfxToneOptions): void {
    const master = this.masterGain;
    if (!master) return;

    const delay = opts.delay ?? 0;
    const duration = Math.max(0.02, opts.duration);
    const attack = Math.max(0, Math.min(opts.attack ?? 0.006, duration * 0.5));
    const t0 = ctx.currentTime + delay;
    const tEnd = t0 + duration;

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    let filter: BiquadFilterNode | null = null;

    osc.type = opts.type ?? 'sine';
    if (typeof opts.detune === 'number') {
      try {
        osc.detune.setValueAtTime(opts.detune, t0);
      } catch {
        // Ignore detune support issues.
      }
    }
    osc.frequency.setValueAtTime(Math.max(1, opts.freq), t0);
    if (typeof opts.endFreq === 'number') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.endFreq), tEnd);
    }

    if (opts.filterType && typeof opts.filterFreq === 'number') {
      filter = ctx.createBiquadFilter();
      filter.type = opts.filterType;
      filter.frequency.setValueAtTime(Math.max(20, opts.filterFreq), t0);
      if (typeof opts.filterEndFreq === 'number') {
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.filterEndFreq), tEnd);
      }
      if (typeof opts.filterQ === 'number') filter.Q.setValueAtTime(opts.filterQ, t0);
      osc.connect(filter);
      filter.connect(gainNode);
    } else {
      osc.connect(gainNode);
    }

    const peak = Math.max(0.0002, opts.gain);
    const gain = gainNode.gain;
    gain.setValueAtTime(0.0001, t0);
    if (attack > 0) {
      gain.exponentialRampToValueAtTime(peak, t0 + attack);
    } else {
      gain.setValueAtTime(peak, t0);
    }
    gain.exponentialRampToValueAtTime(0.0001, tEnd);

    gainNode.connect(master);
    osc.start(t0);
    osc.stop(tEnd + 0.02);
    osc.onended = () => {
      try {
        osc.disconnect();
        gainNode.disconnect();
        filter?.disconnect();
      } catch {
        // Ignore cleanup failures.
      }
    };
  }

  private noise(ctx: AudioContext, opts: SfxNoiseOptions): void {
    const master = this.masterGain;
    if (!master) return;

    const delay = opts.delay ?? 0;
    const duration = Math.max(0.02, opts.duration);
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    let filter: BiquadFilterNode | null = null;
    const gainNode = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    const tEnd = t0 + duration;

    const attack = Math.max(0.001, Math.min(opts.attack ?? 0.004, duration * 0.5));
    const gain = gainNode.gain;
    gain.setValueAtTime(0.0001, t0);
    gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t0 + attack);
    gain.exponentialRampToValueAtTime(0.0001, tEnd);

    if (opts.filterType && typeof opts.filterFreq === 'number') {
      filter = ctx.createBiquadFilter();
      filter.type = opts.filterType;
      filter.frequency.setValueAtTime(Math.max(20, opts.filterFreq), t0);
      if (typeof opts.filterEndFreq === 'number') {
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.filterEndFreq), tEnd);
      }
      if (typeof opts.filterQ === 'number') filter.Q.setValueAtTime(opts.filterQ, t0);
      source.connect(filter);
      filter.connect(gainNode);
    } else {
      source.connect(gainNode);
    }

    gainNode.connect(master);
    source.start(t0);
    source.stop(tEnd + 0.02);
    source.onended = () => {
      try {
        source.disconnect();
        gainNode.disconnect();
        filter?.disconnect();
      } catch {
        // Ignore cleanup failures.
      }
    };
  }

  private synthesize(ctx: AudioContext, type: GameEventType): void {
    switch (type) {
      case 'move_click': {
        // Subtle crisp high-tech tick.
        this.tone(ctx, {
          type: 'square',
          freq: 1320,
          endFreq: 1760,
          duration: 0.045,
          gain: 0.045,
          attack: 0.002,
          filterType: 'highpass',
          filterFreq: 700,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 2640,
          endFreq: 2100,
          duration: 0.05,
          gain: 0.03,
          attack: 0.002,
        });
        break;
      }

      case 'stop_cmd': {
        // Tight low-mid brake/lock thump — instant feedback on Stop.
        this.tone(ctx, {
          type: 'sine',
          freq: 190,
          endFreq: 62,
          duration: 0.15,
          gain: 0.24,
          attack: 0.003,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 120,
          endFreq: 52,
          duration: 0.11,
          gain: 0.13,
          attack: 0.002,
        });
        this.noise(ctx, {
          duration: 0.04,
          gain: 0.05,
          filterType: 'highpass',
          filterFreq: 2200,
        });
        break;
      }

      case 'cast_q': {
        // Snappy plasma zip.
        this.tone(ctx, {
          type: 'sawtooth',
          freq: 620,
          endFreq: 1780,
          duration: 0.12,
          gain: 0.09,
          attack: 0.003,
          filterType: 'bandpass',
          filterFreq: 900,
          filterEndFreq: 2600,
          filterQ: 1.6,
        });
        this.tone(ctx, {
          type: 'square',
          freq: 930,
          endFreq: 2480,
          duration: 0.09,
          gain: 0.045,
          attack: 0.002,
          delay: 0.01,
        });
        break;
      }

      case 'cast_w': {
        // Resonant twin-harmonic sweep.
        this.tone(ctx, {
          type: 'sawtooth',
          freq: 330,
          endFreq: 495,
          duration: 0.28,
          gain: 0.085,
          attack: 0.02,
          filterType: 'lowpass',
          filterFreq: 900,
          filterEndFreq: 2800,
          filterQ: 4,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 440,
          endFreq: 660,
          duration: 0.28,
          gain: 0.075,
          attack: 0.025,
          delay: 0.015,
          filterType: 'lowpass',
          filterFreq: 1200,
          filterEndFreq: 3200,
          filterQ: 3,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 990,
          endFreq: 1480,
          duration: 0.22,
          gain: 0.045,
          attack: 0.02,
          delay: 0.03,
        });
        break;
      }

      case 'dash': {
        // Quick airy whoosh.
        this.noise(ctx, {
          duration: 0.24,
          gain: 0.15,
          attack: 0.02,
          filterType: 'bandpass',
          filterFreq: 600,
          filterEndFreq: 2600,
          filterQ: 1.1,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 420,
          endFreq: 140,
          duration: 0.2,
          gain: 0.06,
          attack: 0.01,
        });
        break;
      }

      case 'blink': {
        // Bright crystalline teleport chime.
        this.tone(ctx, {
          type: 'sine',
          freq: 1318.5,
          duration: 0.34,
          gain: 0.09,
          attack: 0.004,
          filterType: 'highpass',
          filterFreq: 800,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 1975.5,
          duration: 0.3,
          gain: 0.065,
          attack: 0.004,
          delay: 0.025,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 2637,
          duration: 0.24,
          gain: 0.04,
          attack: 0.003,
          delay: 0.05,
        });
        this.noise(ctx, {
          duration: 0.09,
          gain: 0.04,
          filterType: 'highpass',
          filterFreq: 4200,
        });
        break;
      }

      case 'graze': {
        // Shimmering high sparkle ping.
        this.tone(ctx, {
          type: 'sine',
          freq: 2480,
          endFreq: 3200,
          duration: 0.12,
          gain: 0.055,
          attack: 0.003,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 3720,
          endFreq: 4100,
          duration: 0.09,
          gain: 0.03,
          attack: 0.002,
          delay: 0.012,
        });
        break;
      }

      case 's_juke': {
        // Rewarding dual-note ascending chime.
        this.tone(ctx, {
          type: 'triangle',
          freq: 659.25,
          duration: 0.18,
          gain: 0.11,
          attack: 0.006,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 987.77,
          duration: 0.24,
          gain: 0.1,
          attack: 0.006,
          delay: 0.075,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 1318.5,
          duration: 0.18,
          gain: 0.045,
          attack: 0.005,
          delay: 0.085,
        });
        break;
      }

      case 'target_hit': {
        // Crisp percussive pop.
        this.tone(ctx, {
          type: 'sine',
          freq: 420,
          endFreq: 180,
          duration: 0.075,
          gain: 0.15,
          attack: 0.002,
        });
        this.noise(ctx, {
          duration: 0.045,
          gain: 0.06,
          filterType: 'highpass',
          filterFreq: 2800,
        });
        break;
      }

      case 'target_kill': {
        // Harmonic shatter.
        this.noise(ctx, {
          duration: 0.24,
          gain: 0.11,
          filterType: 'highpass',
          filterFreq: 1800,
          filterEndFreq: 5200,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 1240,
          endFreq: 460,
          duration: 0.26,
          gain: 0.09,
          attack: 0.003,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 940,
          endFreq: 310,
          duration: 0.22,
          gain: 0.07,
          attack: 0.003,
          delay: 0.02,
        });
        break;
      }

      case 'player_hit': {
        // Low impact crunch.
        this.tone(ctx, {
          type: 'sine',
          freq: 132,
          endFreq: 42,
          duration: 0.3,
          gain: 0.32,
          attack: 0.004,
        });
        this.tone(ctx, {
          type: 'sawtooth',
          freq: 98,
          endFreq: 36,
          duration: 0.22,
          gain: 0.1,
          attack: 0.004,
          filterType: 'lowpass',
          filterFreq: 420,
          filterEndFreq: 160,
        });
        this.noise(ctx, {
          duration: 0.18,
          gain: 0.14,
          filterType: 'lowpass',
          filterFreq: 700,
          filterEndFreq: 180,
        });
        break;
      }

      case 'beam_fire': {
        // Punchy energy discharge.
        this.tone(ctx, {
          type: 'sawtooth',
          freq: 880,
          endFreq: 220,
          duration: 0.22,
          gain: 0.11,
          attack: 0.005,
          filterType: 'bandpass',
          filterFreq: 1500,
          filterEndFreq: 500,
          filterQ: 2,
        });
        this.noise(ctx, {
          duration: 0.2,
          gain: 0.08,
          filterType: 'bandpass',
          filterFreq: 2400,
          filterEndFreq: 700,
          filterQ: 1.5,
        });
        break;
      }

      case 'aoe_detonate': {
        // Deep punchy detonation.
        this.tone(ctx, {
          type: 'sine',
          freq: 165,
          endFreq: 38,
          duration: 0.38,
          gain: 0.3,
          attack: 0.005,
        });
        this.noise(ctx, {
          duration: 0.3,
          gain: 0.14,
          filterType: 'lowpass',
          filterFreq: 1800,
          filterEndFreq: 180,
        });
        this.tone(ctx, {
          type: 'square',
          freq: 82,
          endFreq: 34,
          duration: 0.26,
          gain: 0.07,
          attack: 0.004,
          filterType: 'lowpass',
          filterFreq: 500,
        });
        break;
      }

      case 'orb_split': {
        // Quick splitting double blip.
        this.tone(ctx, {
          type: 'sine',
          freq: 880,
          endFreq: 1320,
          duration: 0.09,
          gain: 0.09,
          attack: 0.002,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 1174.7,
          endFreq: 1760,
          duration: 0.1,
          gain: 0.07,
          attack: 0.002,
          delay: 0.055,
        });
        this.noise(ctx, {
          duration: 0.04,
          gain: 0.045,
          filterType: 'highpass',
          filterFreq: 3000,
        });
        break;
      }

      case 'game_over': {
        // Clean descending synth cadence.
        this.tone(ctx, {
          type: 'triangle',
          freq: 659.25,
          duration: 0.36,
          gain: 0.11,
          attack: 0.01,
          filterType: 'lowpass',
          filterFreq: 2200,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 523.25,
          duration: 0.36,
          gain: 0.1,
          attack: 0.01,
          delay: 0.14,
          filterType: 'lowpass',
          filterFreq: 2000,
        });
        this.tone(ctx, {
          type: 'triangle',
          freq: 392,
          duration: 0.44,
          gain: 0.1,
          attack: 0.01,
          delay: 0.28,
          filterType: 'lowpass',
          filterFreq: 1700,
        });
        this.tone(ctx, {
          type: 'sine',
          freq: 196,
          duration: 0.44,
          gain: 0.06,
          attack: 0.02,
          delay: 0.28,
        });
        break;
      }

      default:
        break;
    }
  }
}

export default SfxEngine;
