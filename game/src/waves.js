// The wave director: each wave lasts a fixed stretch, spawns rocks faster and
// quicker than the last, and opens with a banner so the escalation reads.
// After the numbered waves the storm keeps rising without a ceiling.

import { FIELD, WAVE } from './config.js';
import { range } from './random.js';

export function createWaves(random, spawnRock) {
  const state = {
    wave: 1,
    /** Seconds into the current wave. */
    elapsed: 0,
    /** Seconds until the next rock spawns. */
    spawnIn: 0.6,
    /** Seconds of wave banner left to show. */
    banner: WAVE.bannerSeconds,
    /** Rocks spawned this wave (for the stats strip). */
    spawned: 0,
  };

  function intervalFor(wave) {
    return Math.max(
      WAVE.spawnIntervalMin,
      WAVE.spawnIntervalStart - (wave - 1) * WAVE.spawnIntervalStep,
    );
  }

  function bannerText(wave) {
    if (wave === 1) return 'WAVE 1 — THE STORM OPENS';
    if (wave === 5) return 'WAVE 5 — THE STORM THICKENS';
    if (wave === 8) return 'WAVE 8 — FULL ASTEROID STORM';
    if (wave >= WAVE.maxNumbered) return `WAVE ${wave} — ENDLESS STORM`;
    return `WAVE ${wave}`;
  }

  return {
    state,

    reset() {
      state.wave = 1;
      state.elapsed = 0;
      state.spawnIn = 0.6;
      state.banner = WAVE.bannerSeconds;
      state.spawned = 0;
    },

    /** The banner line for the wave that is opening now. */
    bannerText() {
      return bannerText(state.wave);
    },

    /** Advance the director one fixed step; spawn rocks and open new waves. */
    step(dt, field) {
      state.elapsed += dt;
      if (state.banner > 0) state.banner -= dt;
      state.spawnIn -= dt;
      if (state.spawnIn <= 0) {
        state.spawnIn = intervalFor(state.wave);
        const roll = random();
        let size = 'large';
        if (roll < 0.3) size = 'small';
        else if (roll < 0.62) size = 'medium';
        let edge = 'top';
        if (state.wave >= WAVE.sideSpawnFromWave && random() < 0.22) {
          edge = random() < 0.5 ? 'left' : 'right';
        }
        spawnRock(size, state.wave, edge);
        state.spawned += 1;
      }
      if (state.elapsed >= WAVE.seconds) {
        state.wave += 1;
        state.elapsed = 0;
        state.banner = WAVE.bannerSeconds;
        state.spawnIn = 0.4;
        field.seedField(state.wave, 3 + Math.min(6, state.wave));
        return { type: 'wave', wave: state.wave, text: bannerText(state.wave) };
      }
      return null;
    },

    /** Rocks per second this wave spawns (for the stats strip). */
    spawnRate() {
      return 1 / intervalFor(state.wave);
    },
  };
}
