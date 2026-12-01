// Neon Market Rush — tuning and constants. One place holds every number the
// world, the renderer and the audio agree on, so a balance change is one edit.

// The playfield is a fixed logical size; the renderer scales it to the window.
export const FIELD = { width: 960, height: 720 };

// The street the scooter rides: stalls line both edges, the road runs between.
// The sky band above the street holds the skyline and the string lights.
export const ROAD = { left: 150, right: 810, top: 150, bottom: 700 };
export const SKY_H = 150;

// The courier's hover-scooter.
export const PLAYER = {
  width: 54,
  height: 76,
  speed: 430,
  dashSpeed: 980,
  dashTime: 0.22,
  dashCooldown: 1.1,
  invulnerableTime: 2.0,
  startX: 480,
  startY: 590,
};

export const LIVES_START = 3;
export const STEP = 1 / 60;
export const BEST_KEY = 'neon-market-rush-best';

// A wave ("night") lasts this long before the next, harder one rolls in.
export const WAVE_SECONDS = 26;
// Lantern pickups inside this window keep the combo alive.
export const COMBO_WINDOW = 3.0;
export const COMBO_MAX = 8;

// Points. Risk pays: a near miss is worth half a lantern, a wave clear pays big.
export const POINTS = {
  lantern: 10,
  nearMiss: 5,
  waveClear: 150,
  powerup: 25,
};

// How the world escalates with each wave. Spawn gap shrinks, speed and the
// share of fast, weaving hazards grow; the counts stay readable, never unfair.
export function waveTuning(wave) {
  return {
    scrollSpeed: 235 + wave * 26,
    spawnGap: Math.max(0.34, 0.8 - wave * 0.05),
    obstacleChance: Math.min(0.62, 0.34 + wave * 0.035),
    lanternChance: 0.45,
    powerupChance: 0.05,
    droneChance: Math.min(0.3, 0.05 + wave * 0.03),
    maxObstacles: Math.min(9, 4 + wave),
  };
}

// Neon palette: hot pink, lantern gold, jade, cyan and violet on deep night.
export const COLORS = {
  nightTop: '#0b0620',
  nightBottom: '#1c0b33',
  road: '#171226',
  roadEdge: '#ff2e88',
  lane: '#ffd166',
  gold: '#ffc53d',
  pink: '#ff2e88',
  cyan: '#2ee6ff',
  jade: '#3dff9e',
  violet: '#9b5cff',
  cream: '#fff6e5',
  danger: '#ff3b30',
};

export const POWERUPS = {
  shield: { color: '#2ee6ff', label: 'SHIELD', seconds: 0 },
  magnet: { color: '#ff5ce1', label: 'MAGNET', seconds: 9 },
  slowmo: { color: '#9b5cff', label: 'SLOW-MO', seconds: 7 },
  double: { color: '#ffc53d', label: 'DOUBLE', seconds: 9 },
};
