// The miner ship: 8-way thrust, mouse steering, and a mining laser that fires
// toward the cursor (or straight up when the mouse never moved). The ship
// carries its own bullets, shield and power-up timers.

import { BULLET, FIELD, PLAYER, POWERUP } from './config.js';

export function createPlayer() {
  const state = {
    x: FIELD.width / 2,
    y: FIELD.height - 130,
    vx: 0,
    vy: 0,
    /** Radians the nose points at; the laser follows it. */
    angle: -Math.PI / 2,
    fireCooldown: 0,
    invulnerable: 0,
    /** Seconds of shield / magnet / slow-mo left. */
    shield: 0,
    magnet: 0,
    slow: 0,
    thrusting: false,
    bullets: [],
  };

  function fireBullet() {
    if (state.bullets.length >= 48) return;
    const noseX = state.x + Math.cos(state.angle) * (PLAYER.radius + 6);
    const noseY = state.y + Math.sin(state.angle) * (PLAYER.radius + 6);
    state.bullets.push({
      x: noseX,
      y: noseY,
      vx: Math.cos(state.angle) * PLAYER.bulletSpeed,
      vy: Math.sin(state.angle) * PLAYER.bulletSpeed,
      life: BULLET.life,
    });
  }

  return {
    state,

    reset() {
      state.x = FIELD.width / 2;
      state.y = FIELD.height - 130;
      state.vx = 0;
      state.vy = 0;
      state.angle = -Math.PI / 2;
      state.fireCooldown = 0;
      state.invulnerable = 0;
      state.shield = 0;
      state.magnet = 0;
      state.slow = 0;
      state.thrusting = false;
      state.bullets.length = 0;
    },

    /** Move one fixed step. `move` is the normalised key vector; `aim` the cursor. */
    step(dt, move, aim, firing, mouseSteering) {
      state.thrusting = move.x !== 0 || move.y !== 0;
      if (mouseSteering && aim) {
        // The ship chases the cursor: fast, direct, and it answers in the same frame.
        const dx = aim.x - state.x;
        const dy = aim.y - state.y;
        const distance = Math.hypot(dx, dy);
        const chase = Math.min(1, distance / 26);
        state.vx = (dx / Math.max(1, distance)) * PLAYER.speed * chase;
        state.vy = (dy / Math.max(1, distance)) * PLAYER.speed * chase;
        if (distance > 4) state.angle = Math.atan2(dy, dx);
      } else {
        state.vx = move.x * PLAYER.speed;
        state.vy = move.y * PLAYER.speed;
        if (move.x !== 0 || move.y !== 0) state.angle = Math.atan2(move.y, move.x);
      }
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      const margin = PLAYER.radius + 4;
      state.x = Math.max(margin, Math.min(FIELD.width - margin, state.x));
      state.y = Math.max(70, Math.min(FIELD.height - margin - 8, state.y));

      if (state.fireCooldown > 0) state.fireCooldown -= dt;
      if (firing && state.fireCooldown <= 0) {
        if (aim && !mouseSteering) state.angle = Math.atan2(aim.y - state.y, aim.x - state.x);
        fireBullet();
        state.fireCooldown = PLAYER.fireInterval;
      }
      if (state.invulnerable > 0) state.invulnerable -= dt;
      if (state.shield > 0) state.shield -= dt;
      if (state.magnet > 0) state.magnet -= dt;
      if (state.slow > 0) state.slow -= dt;

      for (let index = state.bullets.length - 1; index >= 0; index -= 1) {
        const bullet = state.bullets[index];
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;
        bullet.life -= dt;
        if (
          bullet.life <= 0 ||
          bullet.x < -12 ||
          bullet.x > FIELD.width + 12 ||
          bullet.y < -12 ||
          bullet.y > FIELD.height + 12
        ) {
          state.bullets.splice(index, 1);
        }
      }
    },

    /** True while the ship cannot be hurt (just hit, or just spawned). */
    isInvulnerable() {
      return state.invulnerable > 0;
    },

    /** True while the shield ring is up: it eats exactly one hit. */
    hasShield() {
      return state.shield > 0;
    },

    /** Spend the shield on a hit instead of a life. */
    consumeShield() {
      state.shield = 0;
    },

    /** A hit that cost a life: knock the ship back to safety with a blink. */
    takeHit() {
      state.invulnerable = PLAYER.invulnerable;
      state.vx = 0;
      state.vy = 0;
    },

    /** Collect a power-up: refresh its timer. */
    grantPowerup(kind) {
      if (kind === 'shield') state.shield = POWERUP.shieldSeconds;
      if (kind === 'magnet') state.magnet = POWERUP.magnetSeconds;
      if (kind === 'slow') state.slow = POWERUP.slowSeconds;
    },

    /** Slow-mo halves rock speed while its timer runs. */
    slowFactor() {
      return state.slow > 0 ? POWERUP.slowFactor : 1;
    },
  };
}
