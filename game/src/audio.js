// Tiny WebAudio synth: every sound is an oscillator shaped in code, no audio
// files, no network. The context is created lazily on the first user gesture,
// so a page that never gets played stays silent.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** A short tone that slides from `fromHz` to `toHz`. */
  function tone(fromHz, toHz, seconds, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') {
      if (ctx) void ctx.resume();
      if (!ctx || ctx.state === 'suspended') return;
    }
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(fromHz, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  return {
    /** Call from any user gesture so the browser unlocks sound. */
    unlock() {
      ensure();
    },
    shoot() {
      tone(880, 320, 0.09, 'square', 0.05);
    },
    explode() {
      tone(220, 38, 0.35, 'sawtooth', 0.16);
    },
    pickup() {
      tone(660, 1320, 0.12, 'sine', 0.09);
    },
    nearMiss() {
      tone(1046, 1568, 0.14, 'triangle', 0.1);
      setTimeout(() => tone(1568, 2093, 0.12, 'triangle', 0.08), 70);
    },
    hit() {
      tone(160, 40, 0.4, 'sawtooth', 0.2);
    },
    waveHorn() {
      tone(392, 392, 0.16, 'triangle', 0.12);
      setTimeout(() => tone(523, 523, 0.22, 'triangle', 0.12), 150);
    },
    powerup() {
      tone(523, 784, 0.1, 'sine', 0.1);
      setTimeout(() => tone(784, 1046, 0.14, 'sine', 0.1), 90);
    },
    gameOver() {
      tone(392, 98, 0.9, 'sawtooth', 0.14);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
