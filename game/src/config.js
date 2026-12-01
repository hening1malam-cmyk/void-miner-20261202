// VOID MINER — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 18,
  speed: 430,
  fireInterval: 0.14,
  bulletSpeed: 840,
  invulnerable: 2.0,
  thrust: 2600,
};

export const BULLET = { radius: 4, life: 0.9 };

export const LIVES = 3;

/** Asteroid sizes, big to small: a big rock breaks into mediums, a medium into smalls. */
export const ROCK = {
  large: { radius: 52, points: 150, cores: 2, speed: 62 },
  medium: { radius: 34, points: 100, cores: 1, speed: 88 },
  small: { radius: 20, points: 50, cores: 1, speed: 118 },
};

export const CORE = {
  radius: 10,
  points: 25,
  fallSpeed: 78,
  magnetRadius: 170,
  collectRadius: 30,
};

/** Near-miss window and combo rules: risk pays, hesitation resets it. */
export const COMBO = {
  grazeExtra: 30,
  windowSeconds: 3.0,
  nearMissPoints: 50,
  chainPerMultiplier: 2,
  maxMultiplier: 4,
};

/** A wave lasts this long; the spawn director then opens the next one. */
export const WAVE = {
  seconds: 15,
  bannerSeconds: 2.6,
  maxNumbered: 12,
  spawnIntervalStart: 0.95,
  spawnIntervalStep: 0.055,
  spawnIntervalMin: 0.3,
  speedPerWave: 13,
  sideSpawnFromWave: 3,
};

/** Power-ups: shield absorbs one hit, magnet pulls cores, slow-mo halves rock speed. */
export const POWERUP = {
  dropChance: 0.14,
  radius: 14,
  fallSpeed: 64,
  shieldSeconds: 12,
  magnetSeconds: 10,
  slowSeconds: 5,
  slowFactor: 0.45,
};

/** How many of each thing can exist at once; pools are allocated once, at boot. */
export const POOL = { rocks: 90, bullets: 48, cores: 60, texts: 24, particles: 320 };

export const PALETTE = {
  backdrop: '#070b16',
  nebulaA: '#101a33',
  nebulaB: '#1a0f2e',
  star: '#cfe6ff',
  player: '#35e0ff',
  playerDark: '#0e7fa8',
  bullet: '#c8f7ff',
  rock: '#ff5a3c',
  rockDark: '#c22e12',
  rockEdge: '#ffb03a',
  core: '#ffd23d',
  coreDark: '#b98a12',
  shield: '#4dd7ff',
  magnet: '#ff7ad9',
  slow: '#8affc1',
  panel: 'rgba(10, 16, 32, 0.72)',
  text: '#eef4ff',
  muted: '#93a1b8',
  gold: '#ffd23d',
  danger: '#ff4d4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-miner.best';

/** The one-line objective the HUD shows every game, so a first-time player gets it in 3 seconds. */
export const OBJECTIVE = 'DODGE THE RED — COLLECT THE GOLD — NEAR-MISS PAYS ×2';
