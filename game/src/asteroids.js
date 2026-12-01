// The asteroid field: rocks that drift, spin and split, gold cores they drop,
// power-ups, and the explosion particles. One step moves everything, resolves
// every collision, and reports what happened as events the world scores.

import { COMBO, CORE, FIELD, PLAYER, POOL, POWERUP, ROCK } from './config.js';
import { pick, range } from './random.js';

const POWERUP_KINDS = ['shield', 'magnet', 'slow'];

export function createAsteroids(random) {
  const state = {
    rocks: [],
    cores: [],
    powerups: [],
    particles: [],
  };

  function spawnRock(size, wave, edge) {
    if (state.rocks.length >= POOL.rocks) return;
    const spec = ROCK[size];
    const speed = spec.speed + wave * 13;
    let x;
    let y;
    let vx;
    let vy;
    if (edge === 'left') {
      x = -spec.radius;
      y = range(random, 90, FIELD.height * 0.55);
      vx = range(random, speed * 0.5, speed);
      vy = range(random, speed * 0.25, speed * 0.6);
    } else if (edge === 'right') {
      x = FIELD.width + spec.radius;
      y = range(random, 90, FIELD.height * 0.55);
      vx = -range(random, speed * 0.5, speed);
      vy = range(random, speed * 0.25, speed * 0.6);
    } else {
      x = range(random, 30, FIELD.width - 30);
      y = -spec.radius;
      vx = range(random, -46, 46);
      vy = range(random, speed * 0.7, speed * 1.15);
    }
    state.rocks.push({
      x,
      y,
      vx,
      vy,
      radius: spec.radius,
      size,
      rot: range(random, 0, Math.PI * 2),
      rotSpeed: range(random, -1.4, 1.4),
      grazed: false,
      wobble: range(random, 0, Math.PI * 2),
      points: Array.from({ length: 9 }, () => range(random, 0.76, 1.08)),
    });
  }

  function burst(x, y, colour, count, speed) {
    for (let index = 0; index < count; index += 1) {
      if (state.particles.length >= POOL.particles) return;
      const angle = range(random, 0, Math.PI * 2);
      const velocity = range(random, speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: range(random, 0.35, 0.8),
        maxLife: 0.8,
        size: range(random, 2, 5),
        colour,
      });
    }
  }

  function dropCores(x, y, count) {
    for (let index = 0; index < count; index += 1) {
      if (state.cores.length >= POOL.cores) return;
      state.cores.push({
        x: x + range(random, -14, 14),
        y: y + range(random, -14, 14),
        vx: range(random, -40, 40),
        vy: range(random, 10, 60),
        radius: CORE.radius,
        spin: range(random, 0, Math.PI * 2),
      });
    }
  }

  function dropPowerup(x, y) {
    if (state.powerups.length >= 6) return;
    state.powerups.push({
      x,
      y,
      vy: POWERUP.fallSpeed,
      radius: POWERUP.radius,
      kind: pick(random, POWERUP_KINDS),
      spin: 0,
    });
  }

  function splitRock(rock, wave, events) {
    const next = rock.size === 'large' ? 'medium' : 'small';
    for (let index = 0; index < 2; index += 1) {
      if (state.rocks.length >= POOL.rocks) break;
      const spec = ROCK[next];
      const angle = range(random, 0, Math.PI * 2);
      const speed = spec.speed + wave * 13;
      state.rocks.push({
        x: rock.x + Math.cos(angle) * 8,
        y: rock.y + Math.sin(angle) * 8,
        vx: Math.cos(angle) * speed * 0.6 + rock.vx * 0.3,
        vy: Math.abs(Math.sin(angle)) * speed * 0.5 + 30,
        radius: spec.radius,
        size: next,
        rot: range(random, 0, Math.PI * 2),
        rotSpeed: range(random, -2.2, 2.2),
        grazed: false,
        wobble: range(random, 0, Math.PI * 2),
        points: Array.from({ length: 9 }, () => range(random, 0.76, 1.08)),
      });
    }
    events.push({ type: 'split', x: rock.x, y: rock.y, size: rock.size });
  }

  return {
    state,

    reset() {
      state.rocks.length = 0;
      state.cores.length = 0;
      state.powerups.length = 0;
      state.particles.length = 0;
    },

    /** Open a wave with a burst of rocks already in the field, so it starts dense. */
    seedField(wave, count) {
      for (let index = 0; index < count; index += 1) {
        spawnRock(index % 3 === 0 ? 'medium' : 'large', wave, 'top');
        const rock = state.rocks[state.rocks.length - 1];
        if (rock) rock.y = range(random, -40, FIELD.height * 0.4);
      }
    },

    spawnRock,

    burst,

    /** Move everything one fixed step and report collisions as events. */
    step(dt, player, wave, events) {
      const slow = player.slowFactor();
      const ship = player.state;

      for (let index = state.rocks.length - 1; index >= 0; index -= 1) {
        const rock = state.rocks[index];
        rock.wobble += dt * 2;
        rock.x += (rock.vx + Math.sin(rock.wobble) * 12) * dt * slow;
        rock.y += rock.vy * dt * slow;
        rock.rot += rock.rotSpeed * dt * slow;
        const margin = rock.radius + 80;
        if (rock.y > FIELD.height + margin || rock.x < -margin || rock.x > FIELD.width + margin) {
          state.rocks.splice(index, 1);
          continue;
        }

        // Bullets: a hit splits the rock (or shatters it) and pays points.
        for (let b = ship.bullets.length - 1; b >= 0; b -= 1) {
          const bullet = ship.bullets[b];
          const dx = bullet.x - rock.x;
          const dy = bullet.y - rock.y;
          const hitAt = rock.radius + 4;
          if (dx * dx + dy * dy < hitAt * hitAt) {
            ship.bullets.splice(b, 1);
            const spec = ROCK[rock.size];
            burst(rock.x, rock.y, rock.size === 'small' ? '#ffb03a' : '#ff5a3c', rock.size === 'large' ? 16 : 10, 260);
            if (rock.size === 'small') {
              dropCores(rock.x, rock.y, spec.cores);
              if (random() < POWERUP.dropChance) dropPowerup(rock.x, rock.y);
              events.push({ type: 'kill', x: rock.x, y: rock.y, base: spec.points, size: rock.size });
            } else {
              splitRock(rock, wave, events);
              events.push({ type: 'kill', x: rock.x, y: rock.y, base: spec.points, size: rock.size });
            }
            state.rocks.splice(index, 1);
            break;
          }
        }
        if (index >= state.rocks.length || state.rocks[index] !== rock) continue;

        // The ship: a real hit hurts, a graze pays.
        const dx = rock.x - ship.x;
        const dy = rock.y - ship.y;
        const distance = Math.hypot(dx, dy);
        const hitAt = rock.radius + PLAYER.radius - 4;
        if (distance < hitAt) {
          if (!player.isInvulnerable()) {
            events.push({ type: 'hit', x: ship.x, y: ship.y });
            burst(ship.x, ship.y, '#35e0ff', 22, 320);
          }
          rock.y = FIELD.height + rock.radius + 90;
        } else if (!rock.grazed && distance < hitAt + COMBO.grazeExtra + 26) {
          rock.grazed = true;
          events.push({ type: 'nearmiss', x: ship.x, y: ship.y - 30 });
          burst(ship.x, ship.y, '#8affc1', 6, 140);
        }
      }

      for (let index = state.cores.length - 1; index >= 0; index -= 1) {
        const core = state.cores[index];
        const dx = ship.x - core.x;
        const dy = ship.y - core.y;
        const distance = Math.hypot(dx, dy);
        const pull = ship.magnet > 0 ? 340 : CORE.magnetRadius;
        if (distance < pull && distance > 1) {
          const pullSpeed = ship.magnet > 0 ? 520 : 300;
          core.vx += (dx / distance) * pullSpeed * dt;
          core.vy += (dy / distance) * pullSpeed * dt;
        }
        core.x += core.vx * dt;
        core.y += core.vy * dt + CORE.fallSpeed * dt * 0.4;
        core.spin += dt * 5;
        if (distance < CORE.collectRadius + PLAYER.radius) {
          events.push({ type: 'core', x: core.x, y: core.y, base: CORE.points });
          burst(core.x, core.y, '#ffd23d', 8, 160);
          state.cores.splice(index, 1);
        } else if (core.y > FIELD.height + 30) {
          state.cores.splice(index, 1);
        }
      }

      for (let index = state.powerups.length - 1; index >= 0; index -= 1) {
        const powerup = state.powerups[index];
        powerup.y += powerup.vy * dt;
        powerup.spin += dt * 3;
        const dx = ship.x - powerup.x;
        const dy = ship.y - powerup.y;
        if (Math.hypot(dx, dy) < POWERUP.radius + PLAYER.radius + 4) {
          events.push({ type: 'powerup', kind: powerup.kind, x: powerup.x, y: powerup.y });
          burst(powerup.x, powerup.y, '#4dd7ff', 12, 200);
          state.powerups.splice(index, 1);
        } else if (powerup.y > FIELD.height + 30) {
          state.powerups.splice(index, 1);
        }
      }

      for (let index = state.particles.length - 1; index >= 0; index -= 1) {
        const particle = state.particles[index];
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vx *= 1 - 2.2 * dt;
        particle.vy *= 1 - 2.2 * dt;
        particle.life -= dt;
        if (particle.life <= 0) state.particles.splice(index, 1);
      }
    },
  };
}
