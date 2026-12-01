// The risk meter: flying close to a rock without touching it builds a combo
// chain, and the chain multiplies every point that follows. The chain only
// survives while the player keeps taking risks — stand still and it drains.
// Floating score texts are born here, next to the moment that earned them.

import { COMBO } from './config.js';

export function createCombo() {
  const state = {
    chain: 0,
    multiplier: 1,
    /** Seconds left before the chain drains away. */
    timer: 0,
    nearMisses: 0,
    riskBonusEarned: 0,
    /** Floating "+250 RISK BONUS" labels: {x, y, text, life, maxLife, colour}. */
    texts: [],
  };

  function refreshMultiplier() {
    state.multiplier = Math.min(
      COMBO.maxMultiplier,
      1 + Math.floor(state.chain / COMBO.chainPerMultiplier),
    );
  }

  function spawnText(x, y, text, colour) {
    if (state.texts.length >= 24) state.texts.shift();
    // Stagger a label that would land on top of a live one, stacking upward
    // so a burst of bonuses reads as a stack instead of one blurred blob.
    let placedY = y;
    for (const other of state.texts) {
      if (Math.abs(other.x - x) < 90 && Math.abs(other.y - placedY) < 24) placedY -= 24;
    }
    state.texts.push({ x, y: placedY, text, life: 1.1, maxLife: 1.1, colour });
  }

  return {
    state,

    /** A rock grazed the ship: chain +1, timer refilled, bonus points paid. */
    awardNearMiss(x, y) {
      state.chain += 1;
      state.nearMisses += 1;
      state.timer = COMBO.windowSeconds;
      refreshMultiplier();
      const points = COMBO.nearMissPoints * state.multiplier;
      state.riskBonusEarned += points;
      spawnText(
        x,
        y,
        `+${points} RISK BONUS ×${state.multiplier}`,
        state.multiplier >= 3 ? '#ffd23d' : '#8affc1',
      );
      return points;
    },

    /** Points for a kill or a core, multiplied by the live chain. */
    awardPoints(base, x, y, label) {
      const points = base * state.multiplier;
      if (state.multiplier > 1) {
        spawnText(x, y, `+${points} ${label} ×${state.multiplier}`, '#ffd23d');
      }
      return points;
    },

    /** A plain floating label with no score attached (wave banners use it too). */
    label(x, y, text, colour) {
      spawnText(x, y, text, colour);
    },

    /** Any scoring action refreshes the chain timer a little: risk stays alive. */
    refreshTimer() {
      if (state.chain > 0) state.timer = Math.max(state.timer, 1.2);
    },

    /** A hit breaks the chain: the risk meter is the first thing a death costs. */
    breakChain() {
      state.chain = 0;
      state.timer = 0;
      refreshMultiplier();
    },

    reset() {
      state.chain = 0;
      state.multiplier = 1;
      state.timer = 0;
      state.nearMisses = 0;
      state.riskBonusEarned = 0;
      state.texts.length = 0;
    },

    /** Drain the chain timer; float the score labels upward and age them out. */
    update(dt) {
      if (state.chain > 0) {
        state.timer -= dt;
        if (state.timer <= 0) {
          state.chain = 0;
          refreshMultiplier();
        }
      }
      for (let index = state.texts.length - 1; index >= 0; index -= 1) {
        const text = state.texts[index];
        text.y -= 42 * dt;
        text.life -= dt;
        if (text.life <= 0) state.texts.splice(index, 1);
      }
    },
  };
}
