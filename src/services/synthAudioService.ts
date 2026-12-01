import type { VideoMusicMood } from '../types';

export interface SynthSessionHandle {
  stream: MediaStream | null;
  stop: () => void;
}

function getNotesForMood(mood: Exclude<VideoMusicMood, 'Mute'>): {
  tempoMs: number;
  wave: OscillatorType;
  bassWave: OscillatorType;
  melodyHz: number[];
  bassHz: number[];
} {
  if (mood === 'Festive Celebration') {
    // Bright pentatonic celebratory bells (C5 major pentatonic + warm drone)
    return {
      tempoMs: 260,
      wave: 'triangle',
      bassWave: 'sine',
      melodyHz: [523.25, 587.33, 659.25, 783.99, 1046.5, 783.99, 659.25, 880.0],
      bassHz: [261.63, 261.63, 196.0, 261.63],
    };
  }
  if (mood === 'Modern Tech') {
    // Crisp electronic synth arpeggio (A minor / Dorian clean pulse)
    return {
      tempoMs: 210,
      wave: 'sawtooth',
      bassWave: 'triangle',
      melodyHz: [440.0, 523.25, 659.25, 783.99, 659.25, 523.25, 493.88, 659.25],
      bassHz: [110.0, 110.0, 130.81, 146.83],
    };
  }
  // Upbeat Corporate (uplifting C-G-Am-F inspired pulse)
  return {
    tempoMs: 240,
    wave: 'sine',
    bassWave: 'triangle',
    melodyHz: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99],
    bassHz: [261.63, 196.0, 220.0, 174.61],
  };
}

export function startSynthAudio(
  mood: VideoMusicMood,
  options: {
    outputToSpeakers: boolean;
    createMediaStream?: boolean;
  }
): SynthSessionHandle {
  if (mood === 'Mute' || typeof window === 'undefined') {
    return { stream: null, stop: () => {} };
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    return { stream: null, stop: () => {} };
  }

  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.22;

  // Gentle low-pass filter so synth notes sound smooth and non-harsh
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = mood === 'Modern Tech' ? 2200 : 3400;
  filter.connect(masterGain);

  if (options.outputToSpeakers) {
    masterGain.connect(ctx.destination);
  }

  let stream: MediaStream | null = null;
  if (options.createMediaStream && typeof ctx.createMediaStreamDestination === 'function') {
    const dest = ctx.createMediaStreamDestination();
    masterGain.connect(dest);
    stream = dest.stream;
  }

  const cfg = getNotesForMood(mood);
  let step = 0;
  let stopped = false;

  function triggerStep() {
    if (stopped || ctx.state === 'closed') return;
    const now = ctx.currentTime;

    // Lead pluck
    const leadOsc = ctx.createOscillator();
    const leadEnv = ctx.createGain();
    leadOsc.type = cfg.wave;
    leadOsc.frequency.setValueAtTime(cfg.melodyHz[step % cfg.melodyHz.length], now);

    leadEnv.gain.setValueAtTime(0.001, now);
    leadEnv.gain.exponentialRampToValueAtTime(0.28, now + 0.02);
    leadEnv.gain.exponentialRampToValueAtTime(0.001, now + cfg.tempoMs / 1000 * 0.9);

    leadOsc.connect(leadEnv);
    leadEnv.connect(filter);
    leadOsc.start(now);
    leadOsc.stop(now + cfg.tempoMs / 1000);

    // Warm bass every 2nd step
    if (step % 2 === 0) {
      const bassOsc = ctx.createOscillator();
      const bassEnv = ctx.createGain();
      bassOsc.type = cfg.bassWave;
      bassOsc.frequency.setValueAtTime(cfg.bassHz[Math.floor(step / 2) % cfg.bassHz.length], now);

      bassEnv.gain.setValueAtTime(0.001, now);
      bassEnv.gain.exponentialRampToValueAtTime(0.2, now + 0.03);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + (cfg.tempoMs / 1000) * 1.85);

      bassOsc.connect(bassEnv);
      bassEnv.connect(filter);
      bassOsc.start(now);
      bassOsc.stop(now + (cfg.tempoMs / 1000) * 1.9);
    }

    step += 1;
  }

  triggerStep();
  const intervalId = window.setInterval(triggerStep, cfg.tempoMs);

  return {
    stream,
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.clearInterval(intervalId);
      try {
        masterGain.disconnect();
        void ctx.close().catch(() => {});
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}
