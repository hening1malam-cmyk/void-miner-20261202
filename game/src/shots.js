// The screenshot scenes behind ?shot=cover|risk|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by an
// autopilot that dodges rocks, chases cores and fires at the nearest rock, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 38;
const RISK_LIMIT_SECONDS = 45;
const WAVE_LIMIT_SECONDS = 95;
const END_LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;
const HORIZON = 0.6;

const DIRECTIONS = [
  { x: 0, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: -0.7071, y: -0.7071 },
  { x: 0.7071, y: -0.7071 },
  { x: -0.7071, y: 0.7071 },
  { x: 0.7071, y: 0.7071 },
];

/** The smallest distance between the ship and any rock over the next `horizon` seconds if it moves `dir`. */
function clearance(state, dir, horizon) {
  const ship = state.player.state;
  let worst = Infinity;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, ship.x + dir.x * PLAYER.speed * t));
    const y = Math.max(70, Math.min(FIELD.height - PLAYER.radius, ship.y + dir.y * PLAYER.speed * t));
    for (const rock of state.field.state.rocks) {
      const rx = rock.x + rock.vx * t;
      const ry = rock.y + rock.vy * t;
      const distance = Math.hypot(rx - x, ry - y) - rock.radius;
      if (distance < worst) worst = distance;
    }
  }
  return worst;
}

/** The autopilot: pick the move with the most room, leaning toward the nearest core.
 *  In graze mode it instead holds ~85px off the nearest rock, inside the
 *  near-miss band, so the risk shot catches a real RISK BONUS moment.
 *  `fireRange` caps how far away it shoots: close-range fire lets rocks live
 *  long enough to graze, instead of dying the moment they appear. */
function autopilot(world, reckless, graze, fireRange) {
  const state = world;
  const ship = state.player.state;
  let best = DIRECTIONS[0];
  let bestScore = -Infinity;
  for (const dir of DIRECTIONS) {
    const room = clearance(state, dir, reckless ? 0.25 : HORIZON);
    let score;
    if (graze) {
      // `room` is centre distance minus rock radius, and the graze band is
      // room 14..70: hold ~45, and treat anything under 20 as death.
      score = room < 20 ? -1000 + room : -Math.abs(room - 45);
      // Keep the ship in the readable middle band, not hugging the floor.
      const py = ship.y + dir.y * PLAYER.speed * 0.5;
      if (py < 150) score -= (150 - py) * 0.3;
      if (py > 580) score -= (py - 580) * 0.3;
    } else {
      // Room past ~150 is all the same safety: cap it so the pilot drifts
      // through the field (and through graze range) instead of fleeing to a corner.
      score = Math.min(room, 150);
    }
    if (!reckless && !graze) {
      let nearestCore = null;
      let nearestDistance = Infinity;
      for (const core of state.field.state.cores) {
        const distance = Math.hypot(core.x - ship.x, core.y - ship.y);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestCore = core;
        }
      }
      if (nearestCore) {
        const nx = ship.x + dir.x * PLAYER.speed * 0.5;
        const ny = ship.y + dir.y * PLAYER.speed * 0.5;
        const after = Math.hypot(nearestCore.x - nx, nearestCore.y - ny);
        score += (nearestDistance - after) * 0.4;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = dir;
    }
  }
  let aim = null;
  let fire = false;
  // Firing is independent of recklessness: the careless pilot still shoots,
  // it just dodges too late. A fireRange of 0 means "do not shoot".
  if (fireRange > 0) {
    let nearestRock = null;
    let nearestDistance = Infinity;
    for (const rock of state.field.state.rocks) {
      const distance = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestRock = rock;
      }
    }
    if (nearestRock && nearestDistance < fireRange) {
      aim = { x: nearestRock.x, y: nearestRock.y };
      fire = true;
    }
  }
  return { move: best, aim, fire };
}

/** Step the world once with the autopilot steering; returns the event mask. */
function pilotStep(world, reckless, graze, fireRange) {
  const drive = autopilot(world, reckless, graze, fireRange === undefined ? 620 : fireRange);
  return world.step(STEP, drive.move, drive.aim, drive.fire, false);
}

/**
 * Set `world` to the named scene (cover, risk, wave or end; any other name is
 * the title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'cover') {
    // The graze pilot flies close to the rocks on purpose, and fires in bursts:
    // a pilot that shoots everything the moment it appears leaves an empty
    // field, and the cover frame should show the risk meter alive.
    for (let index = 0; index < COVER_SECONDS / STEP; index += 1) {
      const firing = index % 180 < 60 ? 320 : 0;
      if (pilotStep(world, false, true, firing) & EVENT_OVER) break;
    }
    return { screen: world.state.screen === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'risk') {
    let bestChain = 0;
    for (let index = 0; index < RISK_LIMIT_SECONDS / STEP; index += 1) {
      const firing = index % 180 < 60 ? 320 : 0;
      if (pilotStep(world, false, true, firing) & EVENT_OVER) break;
      const combo = world.combo.state;
      if (combo.chain > bestChain) bestChain = combo.chain;
      const bonusVisible = combo.texts.some((text) => text.text.includes('RISK BONUS'));
      // Let the field fill in first, and let the wave banner clear, so the
      // risk moment is not hidden behind the WAVE 2 title card.
      if (world.state.timePlayed > 16 && world.waves.state.banner <= 0 && combo.multiplier >= 2 && bonusVisible) break;
    }
    return { screen: world.state.screen === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    for (let index = 0; index < WAVE_LIMIT_SECONDS / STEP; index += 1) {
      if (pilotStep(world, false) & EVENT_OVER) break;
      if (world.waves.state.wave >= 5 && world.waves.state.banner > 1.6) break;
    }
    return { screen: world.state.screen === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // The careless pilot still shoots in bursts, so the end screen shows real
    // kills — it just reacts too late to survive the storm.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const firing = index % 180 < 60 ? 200 : 0;
      if (pilotStep(world, true, false, firing) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let index = 0; index < 5 / STEP; index += 1) world.stepTitle(STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}
