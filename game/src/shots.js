// The scenes behind ?shot=start|play|rush|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by an
// autopilot that chases lanterns and dodges hazards — so the frame is what a
// real game looks like, and the same seed always gives the same frame. The
// "rush" pilot plays well into wave 4; the "end" pilot is careless and gets
// caught, so its frame is a genuine game over.

import { FIELD, ROAD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const RUSH_SECONDS = 95;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
const HORIZON_PLAY = 0.8;
const HORIZON_RUSH = 0.9;
const HORIZON_END = 0.22;
const MARGIN = 12;

function boxOf(e) {
  return { x: e.x, y: e.y, width: e.width, height: e.height };
}

function hitsPlayer(state, x, y, t, kind) {
  const p = state.player;
  const px = Math.max(ROAD.left - 24, Math.min(ROAD.right + 24 - p.width, x));
  const py = Math.max(ROAD.top + 10, Math.min(700 - p.height, y));
  for (const e of state.entities) {
    if (!e.active) continue;
    if (kind === 'obstacle' && !['stall', 'crate', 'cart', 'drone'].includes(e.kind)) continue;
    if (kind === 'lantern' && e.kind !== 'lantern') continue;
    const ey = e.y + e.speed * t * 0.9;
    if (ey + e.height > py + 8 && ey < py + p.height - 8
      && e.x < px + p.width - 8 + MARGIN && e.x + e.width > px + 8 - MARGIN) return true;
  }
  return false;
}

// Seconds until steering `dir` ({x, y}) runs the scooter into a hazard.
function timeToHit(state, dir, horizon) {
  const p = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = p.x + dir.x * 430 * t;
    const y = p.y + dir.y * 344 * t;
    if (hitsPlayer(state, x, y, t, 'obstacle')) return t;
  }
  return Infinity;
}

function autopilot(state, horizon) {
  const p = state.player;
  // Nearest lantern below the scooter, if any.
  let lantern = null;
  for (const e of state.entities) {
    if (!e.active || e.kind !== 'lantern') continue;
    if (lantern === null || e.y > lantern.y) lantern = e;
  }
  const dirs = [
    { x: 0, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 0 },
    { x: -1, y: -1 }, { x: 1, y: -1 }, { x: 0, y: -1 },
    { x: -1, y: 1 }, { x: 1, y: 1 },
  ];
  let best = dirs[0];
  let bestScore = -Infinity;
  for (const d of dirs) {
    const t = timeToHit(state, d, horizon);
    if (t < 0.12) continue; // Doomed this way.
    let score = t === Infinity ? 10 : t;
    if (lantern) {
      const lx = lantern.x + 17 - (p.x + 27 + d.x * 120);
      const ly = lantern.y + 20 - (p.y + 38 + d.y * 120);
      score -= Math.hypot(lx, ly) / 400;
    } else {
      score -= Math.abs(p.x + 27 - FIELD.width / 2) / 500;
    }
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return { x: best.x, y: best.y, pointer: false };
}

function runFor(state, world, seconds, horizon) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(state, horizon), false, false);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'play') {
    runFor(state, world, PLAY_SECONDS, HORIZON_PLAY);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'rush') {
    runFor(state, world, RUSH_SECONDS, HORIZON_RUSH);
    return { screen: state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    runFor(state, world, END_LIMIT_SECONDS, HORIZON_END);
    return { screen: SCREEN_OVER, best: state.score };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { x: 0, y: 0, pointer: false }, false, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
