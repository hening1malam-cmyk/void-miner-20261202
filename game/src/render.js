// The renderer: one canvas, one logical 1280x720 field scaled to the window.
// It paints the starfield, the rocks, the ship, the cores, the particles, the
// HUD (score, wave, lives, combo meter, stats strip, objective) and the four
// screens — title, play, paused, game over.

import { COMBO, FIELD, FONT, PALETTE, PLAYER, POWERUP } from './config.js';
import { createRandom } from './random.js';
import { comboLine, formatScore, livesLine, objectiveLine, powerupLines, statsStrip } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const starRandom = createRandom(1337);
  const stars = [];
  for (let index = 0; index < 150; index += 1) {
    stars.push({
      x: starRandom() * FIELD.width,
      y: starRandom() * FIELD.height,
      r: 0.6 + starRandom() * 1.7,
      phase: starRandom() * Math.PI * 2,
    });
  }
  const nebulae = [];
  for (let index = 0; index < 5; index += 1) {
    nebulae.push({
      x: starRandom() * FIELD.width,
      y: starRandom() * FIELD.height,
      r: 180 + starRandom() * 220,
      colour: index % 2 === 0 ? PALETTE.nebulaA : PALETTE.nebulaB,
    });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    return scale;
  }

  function drawBackground(time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulae) {
      const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.colour);
      gradient.addColorStop(1, 'rgba(7, 11, 22, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + star.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    const points = rock.points || [];
    for (let index = 0; index < points.length; index += 1) {
      const angle = (index / points.length) * Math.PI * 2;
      const radius = rock.radius * points[index];
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.rockEdge;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 176, 58, 0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rock.radius * 0.3, rock.radius * 0.3, rock.radius * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ship, time) {
    if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      ctx.beginPath();
      ctx.moveTo(-8, 16);
      ctx.lineTo(0, 26 + Math.sin(time * 40) * 5);
      ctx.lineTo(8, 16);
      ctx.closePath();
      ctx.fillStyle = '#ff9a3d';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(15, 14);
    ctx.lineTo(7, 10);
    ctx.lineTo(-7, 10);
    ctx.lineTo(-15, 14);
    ctx.closePath();
    ctx.fillStyle = PALETTE.player;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.playerDark;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -4, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#eafcff';
    ctx.fill();
    ctx.restore();
    if (ship.shield > 0) {
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, PLAYER.radius + 10, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.shield;
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawCore(core) {
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.rotate(core.spin);
    ctx.beginPath();
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      const x = Math.cos(angle) * CORE_RADIUS_DRAW;
      const y = Math.sin(angle) * CORE_RADIUS_DRAW;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.core;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.coreDark;
    ctx.stroke();
    ctx.restore();
  }

  function drawPowerup(powerup) {
    const colours = { shield: PALETTE.shield, magnet: PALETTE.magnet, slow: PALETTE.slow };
    const labels = { shield: 'S', magnet: 'M', slow: '◷' };
    ctx.save();
    ctx.translate(powerup.x, powerup.y);
    ctx.beginPath();
    ctx.arc(0, 0, POWERUP.radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 16, 32, 0.8)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = colours[powerup.kind] || PALETTE.shield;
    ctx.stroke();
    ctx.fillStyle = colours[powerup.kind] || PALETTE.shield;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[powerup.kind] || '?', 0, 1);
    ctx.restore();
  }

  function drawEdgeWarnings(rocks) {
    ctx.fillStyle = PALETTE.danger;
    for (const rock of rocks) {
      if (rock.y < 70 && rock.y > -rock.radius) {
        const x = Math.max(20, Math.min(FIELD.width - 20, rock.x));
        ctx.beginPath();
        ctx.moveTo(x, 74);
        ctx.lineTo(x - 10, 88);
        ctx.lineTo(x + 10, 88);
        ctx.closePath();
        ctx.fill();
      }
      if (rock.x < 10 && rock.x > -rock.radius) {
        ctx.beginPath();
        ctx.moveTo(6, rock.y);
        ctx.lineTo(20, rock.y - 10);
        ctx.lineTo(20, rock.y + 10);
        ctx.closePath();
        ctx.fill();
      }
      if (rock.x > FIELD.width - 10 && rock.x < FIELD.width + rock.radius) {
        ctx.beginPath();
        ctx.moveTo(FIELD.width - 6, rock.y);
        ctx.lineTo(FIELD.width - 20, rock.y - 10);
        ctx.lineTo(FIELD.width - 20, rock.y + 10);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawHud(world, best, time) {
    const state = world.state;
    const wave = world.waves.state.wave;
    const combo = world.combo;

    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 66);
    ctx.fillStyle = 'rgba(53, 224, 255, 0.25)';
    ctx.fillRect(0, 66, FIELD.width, 2);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`WAVE ${wave}`, 20, 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`BEST ${formatScore(best)}`, 20, 60);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('S C O R E', FIELD.width / 2, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 42px ${FONT}`;
    ctx.fillText(formatScore(state.score), FIELD.width / 2, 58);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff5a6e';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(livesLine(state.lives), FIELD.width - 20, 38);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('LIVES', FIELD.width - 20, 60);

    const chips = powerupLines(world.player);
    if (chips.length > 0) {
      ctx.textAlign = 'right';
      ctx.font = `bold 14px ${FONT}`;
      chips.forEach((chip, index) => {
        ctx.fillStyle = PALETTE.shield;
        ctx.fillText(chip, FIELD.width - 20, 84 + index * 18);
      });
    }

    const meterWidth = 260;
    const meterX = FIELD.width / 2 - meterWidth / 2;
    const meterY = 76;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(meterX, meterY, meterWidth, 12);
    const fill = combo.state.chain > 0 ? combo.state.timer / COMBO.windowSeconds : 0;
    ctx.fillStyle = combo.state.multiplier >= 3 ? PALETTE.gold : '#8affc1';
    ctx.fillRect(meterX, meterY, meterWidth * Math.max(0, Math.min(1, fill)), 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(meterX, meterY, meterWidth, 12);
    ctx.textAlign = 'center';
    ctx.fillStyle = combo.state.chain > 0 ? '#ffffff' : PALETTE.muted;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(comboLine(combo), FIELD.width / 2, meterY + 30);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(objectiveLine(), FIELD.width / 2, FIELD.height - 34);
    ctx.fillStyle = 'rgba(10, 16, 32, 0.72)';
    ctx.fillRect(0, FIELD.height - 28, FIELD.width, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(statsStrip(state, wave, combo, best), FIELD.width / 2, FIELD.height - 8);
  }

  function drawBanner(text, subtext) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7, 11, 22, 0.45)';
    ctx.fillRect(0, FIELD.height / 2 - 90, FIELD.width, 120);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText(text, FIELD.width / 2, FIELD.height / 2 - 18);
    if (subtext) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(subtext, FIELD.width / 2, FIELD.height / 2 + 16);
    }
  }

  function drawFloats(texts) {
    ctx.textAlign = 'center';
    ctx.font = `bold 20px ${FONT}`;
    for (const text of texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, text.life / text.maxLife));
      ctx.fillStyle = text.colour;
      // Keep the whole label inside the frame, even when the ship grazed at the edge.
      const halfWidth = ctx.measureText(text.text).width / 2 + 12;
      const x = Math.max(halfWidth, Math.min(FIELD.width - halfWidth, text.x));
      ctx.fillText(text.text, x, text.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(world, best, time) {
    ctx.fillStyle = 'rgba(7, 11, 22, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.player;
    ctx.font = `bold 92px ${FONT}`;
    ctx.fillText('VOID MINER', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('MINE THE STORM  ·  DODGE THE RED  ·  RISK PAYS ×4', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('WASD / ARROWS or MOUSE to fly  ·  SPACE or CLICK to fire', FIELD.width / 2, 380);
    ctx.fillText('Graze a rock without touching it to build your COMBO — up to ×4', FIELD.width / 2, 412);
    ctx.fillText('Blast rocks, collect gold cores, survive 12 waves and beyond', FIELD.width / 2, 444);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(`BEST ${formatScore(best)}`, FIELD.width / 2, 500);
    }
    if (Math.floor(time * 1.6) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 28px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 570);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7, 11, 22, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('PRESS P TO RESUME', FIELD.width / 2, FIELD.height / 2 + 34);
  }

  function drawOver(world, best) {
    const state = world.state;
    ctx.fillStyle = 'rgba(20, 4, 8, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(`FINAL SCORE  ${formatScore(state.score)}`, FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`BEST ${formatScore(best)}`, FIELD.width / 2, 380);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(
      `WAVE ${world.waves.state.wave}  ·  ${state.kills} ROCKS BLASTED  ·  ${world.combo.state.nearMisses} NEAR-MISSES  ·  ${state.coresCollected} CORES`,
      FIELD.width / 2,
      430,
    );
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 24px ${FONT}`;
      ctx.fillText('★ NEW BEST SCORE ★', FIELD.width / 2, 478);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS R TO RESTART', FIELD.width / 2, 540);
  }

  return {
    draw(world, screen, best, time) {
      resize();
      const scale = fit();
      void scale;
      ctx.save();
      const shake = world.state.shake > 0 ? world.state.shake : 0;
      if (shake > 0) {
        ctx.translate(Math.sin(time * 91) * shake * 14, Math.cos(time * 113) * shake * 14);
      }
      drawBackground(time);
      const field = world.field.state;
      for (const rock of field.rocks) drawRock(rock);
      for (const core of field.cores) drawCore(core);
      for (const powerup of field.powerups) drawPowerup(powerup);
      for (const particle of field.particles) {
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
        ctx.fillStyle = particle.colour;
        ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
      }
      ctx.globalAlpha = 1;
      if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawShip(world.player.state, time);
      }
      drawEdgeWarnings(field.rocks);
      drawFloats(world.combo.state.texts);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawHud(world, best, time);
      }
      if (screen === SCREEN_PLAY && world.waves.state.banner > 0) {
        drawBanner(world.waves.bannerText(), 'ROCKS INCOMING — STAY SHARP');
      }
      if (screen === SCREEN_TITLE) drawTitle(world, best, time);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(world, best);
      ctx.restore();
    },
  };
}

// The gold core is drawn a touch smaller than its collision circle, so pickups feel generous.
const CORE_RADIUS_DRAW = 11;
