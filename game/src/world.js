// The world: one state object, one fixed step, every rule in one place. The
// world owns the score, the lives, the wave director and the combo meter, and
// turns the field's events into points, sounds and floating labels. It also
// owns the two QA hooks: render_game_to_text and advanceTime.

import { FIELD, LIVES, STEP } from './config.js';
import { createAsteroids } from './asteroids.js';
import { createCombo } from './combo.js';
import { createPlayer } from './player.js';
import { createRandom } from './random.js';
import { createWaves } from './waves.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;

export function createWorld(randomSeed, audio) {
  const random = createRandom(randomSeed);
  const player = createPlayer();
  const field = createAsteroids(random);
  const combo = createCombo();
  const waves = createWaves(random, (size, wave, edge) => field.spawnRock(size, wave, edge));
  let inputProvider = null;

  const state = {
    score: 0,
    lives: LIVES,
    /** 'title' | 'play' | 'over' — pause lives outside the world, in main.js. */
    screen: 'title',
    kills: 0,
    coresCollected: 0,
    rocksDestroyed: 0,
    shotsFired: 0,
    timePlayed: 0,
    shake: 0,
    /** The last event, in plain words, for the QA text snapshot. */
    lastEvent: 'ready',
  };

  function applyEvent(event) {
    if (event.type === 'kill') {
      state.kills += 1;
      state.rocksDestroyed += 1;
      state.score += combo.awardPoints(event.base, event.x, event.y, 'ORE');
      combo.refreshTimer();
      audio.explode();
      state.lastEvent = `destroyed ${event.size} rock +${event.base}`;
    } else if (event.type === 'core') {
      state.coresCollected += 1;
      state.score += combo.awardPoints(event.base, event.x, event.y, 'CORE');
      combo.refreshTimer();
      audio.pickup();
      state.lastEvent = `collected core +${event.base}`;
    } else if (event.type === 'nearmiss') {
      state.score += combo.awardNearMiss(event.x, event.y);
      audio.nearMiss();
      state.lastEvent = `near-miss! combo x${combo.state.multiplier}`;
    } else if (event.type === 'hit') {
      state.lastEvent = 'hit by a rock';
      if (player.hasShield()) {
        player.consumeShield();
        combo.breakChain();
        audio.hit();
        state.lastEvent = 'shield absorbed the hit';
        state.shake = 0.25;
      } else {
        state.lives -= 1;
        combo.breakChain();
        player.takeHit();
        audio.hit();
        state.shake = 0.5;
        if (state.lives <= 0) {
          state.screen = 'over';
          audio.gameOver();
          state.lastEvent = 'game over';
        }
      }
    } else if (event.type === 'powerup') {
      player.grantPowerup(event.kind);
      audio.powerup();
      combo.label(event.x, event.y - 20, `${event.kind.toUpperCase()}!`, '#4dd7ff');
      state.lastEvent = `picked up ${event.kind}`;
    }
  }

  return {
    state,
    player,
    field,
    combo,
    waves,
    random,

    reset() {
      state.score = 0;
      state.lives = LIVES;
      state.screen = 'play';
      state.kills = 0;
      state.coresCollected = 0;
      state.rocksDestroyed = 0;
      state.shotsFired = 0;
      state.timePlayed = 0;
      state.shake = 0;
      state.lastEvent = 'playing';
      player.reset();
      field.reset();
      combo.reset();
      waves.reset();
      field.seedField(1, 5);
    },

    /** Title-screen drift: rocks float by behind the title, nothing can hurt. */
    stepTitle(dt) {
      if (field.state.rocks.length < 7) {
        field.spawnRock('large', 1, 'top');
        const rock = field.state.rocks[field.state.rocks.length - 1];
        if (rock) rock.y = random() * 760 - 40;
      }
      for (let index = field.state.rocks.length - 1; index >= 0; index -= 1) {
        const rock = field.state.rocks[index];
        rock.y += rock.vy * dt * 0.5;
        rock.rot += rock.rotSpeed * dt * 0.5;
        if (rock.y > FIELD.height + rock.radius + 40) {
          field.state.rocks.splice(index, 1);
        }
      }
    },

    /**
     * One fixed step of play. `move` is the normalised key vector, `aim` the
     * cursor (or null), `firing` whether the laser is held. Returns an event mask.
     */
    step(dt, move, aim, firing, mouseSteering) {
      if (state.screen !== 'play') return 0;
      state.timePlayed += dt;
      const before = player.state.bullets.length;
      player.step(dt, move, aim, firing, mouseSteering);
      if (player.state.bullets.length > before) state.shotsFired += 1;

      const events = [];
      field.step(dt, player, waves.state.wave, events);
      let mask = 0;
      for (const event of events) {
        applyEvent(event);
        if (event.type === 'hit') mask |= EVENT_HIT;
      }
      if (state.screen === 'over') mask |= EVENT_OVER;

      const waveEvent = waves.step(dt, field);
      if (waveEvent) {
        mask |= EVENT_WAVE;
        audio.waveHorn();
        state.lastEvent = waveEvent.text;
      }
      combo.update(dt);
      if (state.shake > 0) state.shake -= dt;
      return mask;
    },

    /** Step the world forward by `ms` without drawing: the deterministic QA hook. */
    advanceTime(ms) {
      const steps = Math.round(ms / (STEP * 1000));
      let mask = 0;
      for (let index = 0; index < steps; index += 1) {
        const drive = inputProvider
          ? inputProvider()
          : { move: { x: 0, y: 0 }, aim: null, fire: false, mouse: false };
        mask |= this.step(STEP, drive.move, drive.aim, drive.fire, drive.mouse);
      }
      return mask;
    },

    /**
     * Who feeds advanceTime its input (main.js registers the live devices).
     * Without a provider the world steps with no input, which keeps the hook
     * fully deterministic for scripted play-tests.
     */
    setInputProvider(provider) {
      inputProvider = provider;
    },

    /** A plain-text snapshot of the whole game, for play-tests and debugging. */
    renderGameToText() {
      const ship = player.state;
      const lines = [
        `screen=${state.screen} score=${state.score} lives=${state.lives} wave=${waves.state.wave}`,
        `ship x=${Math.round(ship.x)} y=${Math.round(ship.y)} angle=${ship.angle.toFixed(2)} shield=${ship.shield.toFixed(1)} magnet=${ship.magnet.toFixed(1)} slow=${ship.slow.toFixed(1)}`,
        `combo chain=${combo.state.chain} multiplier=x${combo.state.multiplier} timer=${combo.state.timer.toFixed(2)} nearMisses=${combo.state.nearMisses} riskBonus=${combo.state.riskBonusEarned}`,
        `rocks=${field.state.rocks.length} bullets=${ship.bullets.length} cores=${field.state.cores.length} powerups=${field.state.powerups.length} particles=${field.state.particles.length}`,
        `kills=${state.kills} coresCollected=${state.coresCollected} shotsFired=${state.shotsFired} time=${state.timePlayed.toFixed(1)}s`,
        `wave elapsed=${waves.state.elapsed.toFixed(1)}s banner=${waves.state.banner.toFixed(2)} spawned=${waves.state.spawned}`,
        `lastEvent=${state.lastEvent}`,
      ];
      for (const rock of field.state.rocks.slice(0, 8)) {
        lines.push(`rock ${rock.size} x=${Math.round(rock.x)} y=${Math.round(rock.y)} r=${rock.radius} grazed=${rock.grazed}`);
      }
      for (const text of combo.state.texts.slice(0, 6)) {
        lines.push(`float "${text.text}" x=${Math.round(text.x)} y=${Math.round(text.y)}`);
      }
      return lines.join('\n');
    },
  };
}
