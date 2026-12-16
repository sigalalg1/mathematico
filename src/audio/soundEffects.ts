export type SoundName =
  | 'fire'
  | 'hit'
  | 'miss'
  | 'stageComplete'
  | 'gameComplete'
  | 'move'
  | 'phaseChange'
  | 'cut'
  | 'select'
  | 'footballKick'
  | 'footballSave'
  | 'footballPost'
  | 'footballGoal'
  | 'whistle'
  | 'correct'
  | 'wrong';

let sharedContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedContext) {
      const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;
      sharedContext = new AudioContextClass();
    }
    if (sharedContext.state === 'suspended') {
      void sharedContext.resume();
    }
    return sharedContext;
  } catch {
    return null;
  }
}

interface ToneOptions {
  freq: number;
  freqEnd?: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

/**
 * A few pitch-shifted variants of the sounds played on nearly every question
 * (correct/wrong/shoot/select), so a long practice session doesn't hear the
 * exact same tone dozens of times in a row. Each entry is a frequency
 * multiplier applied to that sound's base pitches — same timbre/rhythm
 * "family", just transposed, so it still reads as the same effect.
 */
const VARIANT_PITCH: Record<string, number[]> = {
  hit: [1, 1.122, 0.891, 1.26], // ~+2 semitones, ~-2 semitones, ~+4 semitones
  miss: [1, 0.89, 1.09],
  fire: [1, 1.15, 0.87],
  select: [1, 1.19, 0.84],
};

/** Avoids repeating the same variant twice in a row for a given sound. */
const lastVariant = new Map<string, number>();

function pickVariantPitch(name: string): number {
  const pitches = VARIANT_PITCH[name];
  if (!pitches || pitches.length <= 1) return 1;
  const previous = lastVariant.get(name);
  let index = Math.floor(Math.random() * pitches.length);
  if (pitches.length > 1 && index === previous) {
    index = (index + 1) % pitches.length;
  }
  lastVariant.set(name, index);
  return pitches[index];
}

function tone(ctx: AudioContext, { freq, freqEnd, start, duration, type = 'sine', gain = 0.15 }: ToneOptions): void {
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, start);
  if (freqEnd) {
    oscillator.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
  }

  gainNode.gain.setValueAtTime(0, start);
  gainNode.gain.linearRampToValueAtTime(gain, start + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

let soundMuted = false;

/** The primary app's profile switch: when the child turned sound off, no game or answer sound plays at all. */
export function setSoundMuted(muted: boolean): void {
  soundMuted = muted;
}

/**
 * Short, synthesized game sounds — no audio assets to load or license.
 * Designed to be reused by any future Mathletica game via playSound(name).
 */
export function playSoundEffect(name: SoundName): void {
  if (soundMuted) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    switch (name) {
      case 'fire': {
        const p = pickVariantPitch(name);
        tone(ctx, { freq: 900 * p, freqEnd: 320 * p, start: now, duration: 0.1, type: 'triangle', gain: 0.11 });
        break;
      }
      case 'hit': {
        const p = pickVariantPitch(name);
        tone(ctx, { freq: 440 * p, start: now, duration: 0.09, type: 'sine', gain: 0.16 });
        tone(ctx, { freq: 660 * p, start: now + 0.06, duration: 0.14, type: 'sine', gain: 0.15 });
        tone(ctx, { freq: 880 * p, start: now + 0.12, duration: 0.2, type: 'sine', gain: 0.13 });
        break;
      }
      case 'miss': {
        const p = pickVariantPitch(name);
        tone(ctx, { freq: 220 * p, freqEnd: 150 * p, start: now, duration: 0.2, type: 'sine', gain: 0.07 });
        break;
      }
      case 'stageComplete':
        tone(ctx, { freq: 523.25, start: now, duration: 0.12, type: 'sine', gain: 0.13 });
        tone(ctx, { freq: 659.25, start: now + 0.1, duration: 0.18, type: 'sine', gain: 0.13 });
        break;
      case 'gameComplete':
        tone(ctx, { freq: 523.25, start: now, duration: 0.12, type: 'sine', gain: 0.14 });
        tone(ctx, { freq: 659.25, start: now + 0.1, duration: 0.12, type: 'sine', gain: 0.14 });
        tone(ctx, { freq: 783.99, start: now + 0.2, duration: 0.22, type: 'sine', gain: 0.15 });
        break;
      case 'move':
        tone(ctx, { freq: 520, start: now, duration: 0.05, type: 'square', gain: 0.05 });
        break;
      case 'phaseChange':
        tone(ctx, { freq: 587.33, start: now, duration: 0.08, type: 'sine', gain: 0.12 });
        tone(ctx, { freq: 880, start: now + 0.07, duration: 0.1, type: 'sine', gain: 0.1 });
        break;
      // A short mechanical "shhk" for a blade coming down through a whole.
      case 'cut':
        tone(ctx, { freq: 1200, freqEnd: 240, start: now, duration: 0.14, type: 'sawtooth', gain: 0.06 });
        tone(ctx, { freq: 180, start: now + 0.1, duration: 0.09, type: 'triangle', gain: 0.09 });
        break;
      // A soft click for picking a piece up or putting it back.
      case 'select': {
        const p = pickVariantPitch(name);
        tone(ctx, { freq: 760 * p, start: now, duration: 0.06, type: 'sine', gain: 0.08 });
        break;
      }
      case 'footballKick':
        tone(ctx, { freq: 150, freqEnd: 75, start: now, duration: 0.09, type: 'triangle', gain: 0.14 });
        break;
      case 'footballSave':
        tone(ctx, { freq: 190, freqEnd: 120, start: now, duration: 0.16, type: 'sine', gain: 0.09 });
        break;
      case 'footballPost':
        tone(ctx, { freq: 1250, start: now, duration: 0.16, type: 'triangle', gain: 0.11 });
        break;
      case 'footballGoal':
        tone(ctx, { freq: 520, start: now, duration: 0.12, type: 'square', gain: 0.07 });
        tone(ctx, { freq: 720, start: now + 0.08, duration: 0.18, type: 'sine', gain: 0.13 });
        tone(ctx, { freq: 920, start: now + 0.17, duration: 0.24, type: 'sine', gain: 0.1 });
        break;
      // Answer feedback for children: a bright, rising two-note "ding-ding" (G5 then C6).
      case 'correct':
        tone(ctx, { freq: 783.99, start: now, duration: 0.14, type: 'sine', gain: 0.12 });
        tone(ctx, { freq: 1046.5, start: now + 0.09, duration: 0.24, type: 'sine', gain: 0.12 });
        break;
      // A soft, low, falling "uh-oh" (G4 then E4, sine only): gentle, never buzzy or loud.
      case 'wrong':
        tone(ctx, { freq: 392, start: now, duration: 0.16, type: 'sine', gain: 0.09 });
        tone(ctx, { freq: 311.13, start: now + 0.13, duration: 0.26, type: 'sine', gain: 0.08 });
        break;
      case 'whistle':
        tone(ctx, { freq: 1400, start: now, duration: 0.12, type: 'sine', gain: 0.08 });
        tone(ctx, { freq: 1750, start: now + 0.1, duration: 0.18, type: 'sine', gain: 0.07 });
        break;
    }
  } catch {
    // Sound must never interrupt gameplay.
  }
}
