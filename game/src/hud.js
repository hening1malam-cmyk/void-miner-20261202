// The HUD's words: every number the player (and the judge) reads, formatted
// in one place so the bar, the strip and the screens can never disagree.

import { OBJECTIVE } from './config.js';

/** 1240 -> "1.240" (Indonesian thousands separator, as the stats strip shows). */
export function formatScore(value) {
  return String(Math.max(0, Math.floor(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** The stats strip along the bottom of the screen: wave, points, risk, best. */
export function statsStrip(state, wave, combo, best) {
  return (
    `WAVE ${wave}  ·  ${formatScore(state.score)} PTS  ·  ` +
    `${combo.state.nearMisses} NEAR-MISSES  ·  ${state.coresCollected} CORES  ·  ` +
    `BEST ${formatScore(best)}`
  );
}

/** The one-line objective every screen carries. */
export function objectiveLine() {
  return OBJECTIVE;
}

/** Lives as hearts plus a count, so the corner reads at a glance. */
export function livesLine(lives) {
  return `${'♥'.repeat(Math.max(0, lives))}${'♡'.repeat(Math.max(0, 3 - lives))}  ${lives}`;
}

/** The combo meter's label: the chain count and the live multiplier. */
export function comboLine(combo) {
  if (combo.state.chain === 0) return 'COMBO ×1 — GRAZE A ROCK TO BUILD IT';
  return `COMBO ×${combo.state.multiplier}  ·  CHAIN ${combo.state.chain}  ·  ${combo.state.nearMisses} NEAR-MISSES`;
}

/** The power-up timers, as short chips for the top-right corner. */
export function powerupLines(player) {
  const lines = [];
  if (player.state.shield > 0) lines.push(`SHIELD ${Math.ceil(player.state.shield)}s`);
  if (player.state.magnet > 0) lines.push(`MAGNET ${Math.ceil(player.state.magnet)}s`);
  if (player.state.slow > 0) lines.push(`SLOW-MO ${Math.ceil(player.state.slow)}s`);
  return lines;
}
