// The night market itself: what spawns, what moves, what collides, what pays.
// The world is pure state and stepping — no drawing, no sound — so the
// screenshot stager can run it forward headlessly with an autopilot.

import {
  COMBO_MAX, COMBO_WINDOW, FIELD, LIVES_START, PLAYER, POINTS, POWERUPS,
  ROAD, STEP, WAVE_SECONDS, waveTuning,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWERUP = 16;
export const EVENT_DASH = 32;
export const EVENT_NEAR = 64;

export const KIND_LANTERN = 'lantern';
export const KIND_STALL = 'stall';
export const KIND_CRATE = 'crate';
export const KIND_CART = 'cart';
export const KIND_DRONE = 'drone';
export const KIND_POWERUP = 'powerup';

const OBSTACLE_KINDS = [KIND_STALL, KIND_CRATE, KIND_CART, KIND_DRONE];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function shrinkBox(e, pad) {
  return { x: e.x + pad, y: e.y + pad, width: e.width - pad * 2, height: e.height - pad * 2 };
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES_START,
    wave: 1,
    waveTime: 0,
    combo: 0,
    comboTimer: 0,
    lanterns: 0,
    nearMisses: 0,
    dashes: 0,
    player: {
      x: PLAYER.startX - PLAYER.width / 2,
      y: PLAYER.startY - PLAYER.height / 2,
      width: PLAYER.width,
      height: PLAYER.height,
      dashTimer: 0,
      dashCooldown: 0,
      invulnerable: 0,
      shield: false,
      tilt: 0,
      trail: 0,
    },
    entities: [],
    particles: [],
    popups: [],
    banner: null,
    bannerTimer: 0,
    magnetTimer: 0,
    slowmoTimer: 0,
    doubleTimer: 0,
    spawnTimer: 0,
    scroll: 0,
    shake: 0,
    flash: 0,
  };

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1.1, max: 1.1 });
    if (state.popups.length > 24) state.popups.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 40,
        life: random.range(0.4, 0.9),
        max: 0.9,
        size: random.range(2, 6),
        color,
      });
    }
    if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
  }

  function showBanner(text, sub) {
    state.banner = { text, sub };
    state.bannerTimer = 2.2;
  }

  function makeLantern(x) {
    return {
      kind: KIND_LANTERN, x: x - 17, y: -40, width: 34, height: 40,
      speed: 0, sway: random.range(0, Math.PI * 2), swaySpeed: random.range(1.2, 2.4),
      hue: random.pick(['#ffc53d', '#ff9d5c', '#ff5c8a', '#7ef0c1']),
      active: true, scored: false, seed: random.range(0, 100),
    };
  }

  function makeObstacle(kind, x, tuning) {
    const base = tuning.scrollSpeed * random.range(0.85, 1.15);
    if (kind === KIND_STALL) {
      return { kind, x: x - 62, y: -110, width: 124, height: 100, speed: base * 0.9, active: true, scored: false, hue: random.pick(['#ff2e88', '#9b5cff', '#2ee6ff']), awning: random.pick(['#ffd166', '#ff5c8a', '#3dff9e']) };
    }
    if (kind === KIND_CRATE) {
      return { kind, x: x - 26, y: -56, width: 52, height: 52, speed: base, active: true, scored: false, hue: '#c98a4b', spin: random.range(-1, 1) };
    }
    if (kind === KIND_CART) {
      return { kind, x: x - 44, y: -84, width: 88, height: 76, speed: base * 1.05, active: true, scored: false, hue: '#ff7a3d', drift: random.range(-36, 36) };
    }
    return { kind, x: x - 30, y: -64, width: 60, height: 56, speed: base * 1.25, active: true, scored: false, hue: '#ff3b30', weave: random.range(0, Math.PI * 2) };
  }

  function makePowerup(x) {
    const kind = random.pick(Object.keys(POWERUPS));
    return {
      kind: KIND_POWERUP, power: kind, x: x - 20, y: -44, width: 40, height: 40,
      speed: 200, active: true, scored: false, sway: random.range(0, Math.PI * 2),
      swaySpeed: random.range(1.2, 2.4),
    };
  }

  function spawnRow() {
    const tuning = waveTuning(state.wave);
    const roll = random.next();
    const laneX = () => random.range(ROAD.left + 30, ROAD.right - 30);
    if (roll < tuning.lanternChance) {
      // Lanterns come in little arcs of four: a line worth chasing.
      const cx = laneX();
      for (let i = 0; i < 4; i += 1) {
        const l = makeLantern(cx + (i - 1.5) * 44);
        l.y = -40 - i * 30;
        state.entities.push(l);
      }
      return;
    }
    if (roll < tuning.lanternChance + tuning.powerupChance) {
      state.entities.push(makePowerup(laneX()));
      return;
    }
    // An obstacle row: one or two hazards, never a wall with no gap.
    const count = state.entities.filter((e) => e.active && OBSTACLE_KINDS.includes(e.kind)).length;
    if (count >= tuning.maxObstacles) return;
    const kindRoll = random.next();
    const kind = kindRoll < tuning.droneChance ? KIND_DRONE
      : kindRoll < tuning.droneChance + 0.3 ? KIND_CART
      : kindRoll < tuning.droneChance + 0.55 ? KIND_STALL : KIND_CRATE;
    const first = makeObstacle(kind, laneX(), tuning);
    state.entities.push(first);
    if (random.next() < 0.4 && count + 1 < tuning.maxObstacles) {
      let secondX = laneX();
      let tries = 0;
      while (Math.abs(secondX - (first.x + first.width / 2)) < 190 && tries < 6) {
        secondX = laneX();
        tries += 1;
      }
      const second = makeObstacle(random.pick([KIND_CRATE, KIND_CART]), secondX, tuning);
      second.y = -40 - random.range(60, 160);
      state.entities.push(second);
    }
  }

  function startWave(wave) {
    state.wave = wave;
    state.waveTime = 0;
    const names = ['FIRST NIGHT', 'RUSH HOUR', 'LANTERN PARADE', 'MIDNIGHT MADNESS', 'FESTIVAL FRENZY'];
    const name = names[Math.min(wave - 1, names.length - 1)];
    showBanner(`WAVE ${wave} — ${name}`, wave === 1 ? 'Collect lanterns. Dodge everything else.' : 'Faster. Denser. Brighter.');
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = LIVES_START;
    state.wave = 1;
    state.waveTime = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.lanterns = 0;
    state.nearMisses = 0;
    state.dashes = 0;
    state.player.x = PLAYER.startX - PLAYER.width / 2;
    state.player.y = PLAYER.startY - PLAYER.height / 2;
    state.player.dashTimer = 0;
    state.player.dashCooldown = 0;
    state.player.invulnerable = 0;
    state.player.shield = false;
    state.player.tilt = 0;
    state.entities = [];
    state.particles = [];
    state.popups = [];
    state.magnetTimer = 0;
    state.slowmoTimer = 0;
    state.doubleTimer = 0;
    state.spawnTimer = 0.4;
    state.scroll = 0;
    state.shake = 0;
    state.flash = 0;
    startWave(1);
    // Opening sprinkle so the first screen is already alive.
    for (let i = 0; i < 4; i += 1) {
      const l = makeLantern(random.range(ROAD.left + 60, ROAD.right - 60));
      l.y = random.range(120, 560);
      state.entities.push(l);
    }
  }

  function loseLife() {
    state.combo = 0;
    state.comboTimer = 0;
    state.shake = 14;
    state.flash = 0.35;
    burst(state.player.x + 27, state.player.y + 38, '#ff3b30', 26, 260);
    burst(state.player.x + 27, state.player.y + 38, '#ffc53d', 14, 180);
    if (state.player.shield) {
      state.player.shield = false;
      state.player.invulnerable = 1.2;
      addPopup(state.player.x + 27, state.player.y - 10, 'SHIELD SAVED YOU', '#2ee6ff');
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.player.invulnerable = PLAYER.invulnerableTime;
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  // One fixed step. `steer` is {x, y, pointer} from input (or the autopilot);
  // `dash` asks for a dash; `attract` runs the world as a title-screen demo.
  function step(dt, steer, dash, attract) {
    let events = 0;
    const tuning = waveTuning(state.wave);
    const slow = state.slowmoTimer > 0 ? 0.55 : 1;
    const scrollSpeed = tuning.scrollSpeed * slow;
    state.time += dt;
    state.scroll += scrollSpeed * dt;
    state.waveTime += dt;
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    state.shake = Math.max(0, state.shake - dt * 30);
    state.flash = Math.max(0, state.flash - dt * 1.4);
    state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    state.slowmoTimer = Math.max(0, state.slowmoTimer - dt);
    state.doubleTimer = Math.max(0, state.doubleTimer - dt);
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;

    const p = state.player;
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    if (dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      state.dashes += 1;
      events |= EVENT_DASH;
      burst(p.x + 27, p.y + 70, '#2ee6ff', 10, 160);
    }
    p.dashTimer = Math.max(0, p.dashTimer - dt);

    // Steering. Keys move at full speed; the pointer pulls the scooter toward
    // it, faster the further away it is, so mouse play feels precise.
    const speed = p.dashTimer > 0 ? PLAYER.dashSpeed : PLAYER.speed;
    if (steer.pointer) {
      const tx = steer.x - p.width / 2;
      const ty = steer.y - p.height / 2;
      const dx = tx - p.x;
      const dy = ty - p.y;
      const dist = Math.hypot(dx, dy);
      const stepLen = Math.min(dist, speed * 1.25 * dt);
      if (dist > 2) {
        p.x += (dx / dist) * stepLen;
        p.y += (dy / dist) * stepLen;
      }
      p.tilt += ((dx > 6 ? 0.16 : dx < -6 ? -0.16 : 0) - p.tilt) * 0.2;
    } else {
      p.x += steer.x * speed * dt;
      p.y += steer.y * speed * dt * 0.8;
      p.tilt += ((steer.x * 0.18) - p.tilt) * 0.2;
    }
    if (p.dashTimer > 0) p.y -= speed * dt * 0.55;
    p.x = Math.max(ROAD.left - 24, Math.min(ROAD.right + 24 - p.width, p.x));
    p.y = Math.max(ROAD.top + 10, Math.min(ROAD.bottom - p.height, p.y));
    p.trail -= dt;
    if (p.trail <= 0 && (Math.abs(steer.x) > 0 || p.dashTimer > 0)) {
      p.trail = 0.03;
      state.particles.push({
        x: p.x + 27 + random.range(-8, 8), y: p.y + p.height - 4,
        vx: random.range(-12, 12), vy: random.range(90, 160),
        life: 0.35, max: 0.35, size: random.range(2, 4),
        color: p.dashTimer > 0 ? '#2ee6ff' : '#ff2e88',
      });
    }

    // Spawning.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnRow();
      state.spawnTimer = tuning.spawnGap * random.range(0.75, 1.25);
    }

    // Wave rollover: clear bonus, banner, fanfare flag.
    if (state.waveTime >= WAVE_SECONDS) {
      const bonus = POINTS.waveClear + (state.wave - 1) * 50;
      state.score += bonus;
      addPopup(FIELD.width / 2, 300, `WAVE CLEAR  +${bonus}`, '#3dff9e');
      burst(FIELD.width / 2, 320, '#3dff9e', 30, 300);
      burst(FIELD.width / 2, 320, '#ffc53d', 20, 240);
      events |= EVENT_WAVE;
      startWave(state.wave + 1);
    }

    // Entities move, sway, weave and leave.
    const playerBox = shrinkBox(p, 8);
    for (const e of state.entities) {
      if (!e.active) continue;
      const entitySpeed = (e.kind === KIND_LANTERN || e.kind === KIND_POWERUP)
        ? scrollSpeed * 0.92 : (e.speed ?? scrollSpeed) * slow;
      e.y += entitySpeed * dt;
      if (e.kind === KIND_LANTERN || e.kind === KIND_POWERUP) {
        e.sway += dt * e.swaySpeed;
        e.x += Math.sin(e.sway) * 22 * dt;
      } else if (e.kind === KIND_CART) {
        e.x += Math.sin(state.time * 0.9 + e.y * 0.01) * e.drift * dt;
      } else if (e.kind === KIND_DRONE) {
        e.weave += dt * 2.2;
        e.x += Math.sin(e.weave) * 70 * dt;
        // Rival drones drift toward the courier's lane.
        e.x += Math.sign(p.x + 27 - (e.x + e.width / 2)) * 26 * dt;
      }
      e.x = Math.max(ROAD.left - 70, Math.min(ROAD.right + 70 - e.width, e.x));
      if (e.y > FIELD.height + 90) {
        e.active = false;
        continue;
      }

      // Magnet pulls lanterns and power-ups toward the scooter.
      if (state.magnetTimer > 0 && (e.kind === KIND_LANTERN || e.kind === KIND_POWERUP)) {
        const dx = p.x + 27 - (e.x + e.width / 2);
        const dy = p.y + 38 - (e.y + e.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 260 && dist > 1) {
          e.x += (dx / dist) * 340 * dt;
          e.y += (dy / dist) * 340 * dt;
        }
      }

      // Near miss: an obstacle slips past the scooter, close but untouched.
      if (!attract && !e.scored && OBSTACLE_KINDS.includes(e.kind) && e.y > p.y + p.height + 4) {
        e.scored = true;
        const gap = Math.min(
          Math.abs(e.x + e.width - p.x),
          Math.abs(p.x + p.width - e.x),
        );
        if (gap < 46) {
          state.nearMisses += 1;
          state.score += POINTS.nearMiss;
          addPopup(p.x + 27, p.y - 8, `CLOSE! +${POINTS.nearMiss}`, '#2ee6ff');
          events |= EVENT_NEAR;
        }
      }

      // Title-screen demo: nothing is collected and nothing hurts.
      if (attract) continue;
      if (!overlaps(playerBox, shrinkBox(e, e.kind === KIND_LANTERN ? 2 : 5))) continue;

      if (e.kind === KIND_LANTERN) {
        e.active = false;
        state.lanterns += 1;
        state.combo = Math.min(state.combo + 1, COMBO_MAX);
        state.comboTimer = COMBO_WINDOW;
        const mult = state.doubleTimer > 0 ? 2 : 1;
        const gain = POINTS.lantern * state.combo * mult;
        state.score += gain;
        addPopup(e.x + 17, e.y, `+${gain}`, state.combo >= 4 ? '#ffc53d' : '#fff6e5');
        burst(e.x + 17, e.y + 20, e.hue, 10, 170);
        events |= EVENT_PICKUP;
      } else if (e.kind === KIND_POWERUP) {
        e.active = false;
        state.score += POINTS.powerup;
        const def = POWERUPS[e.power];
        if (e.power === 'shield') state.player.shield = true;
        if (e.power === 'magnet') state.magnetTimer = def.seconds;
        if (e.power === 'slowmo') state.slowmoTimer = def.seconds;
        if (e.power === 'double') state.doubleTimer = def.seconds;
        addPopup(e.x + 20, e.y, `${def.label}! +${POINTS.powerup}`, def.color);
        burst(e.x + 20, e.y + 20, def.color, 14, 200);
        events |= EVENT_POWERUP;
      } else if (p.invulnerable <= 0 && p.dashTimer <= 0) {
        e.active = false;
        events |= loseLife();
        if (events & EVENT_OVER) break;
      }
    }
    state.entities = state.entities.filter((e) => e.active);

    // Particles and popups age out.
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const pop of state.popups) {
      pop.y -= 34 * dt;
      pop.life -= dt;
    }
    state.popups = state.popups.filter((pop) => pop.life > 0);

    if (attract) {
      // Title-screen demo: the scooter weaves on its own so the backdrop lives.
      p.x = FIELD.width / 2 - 27 + Math.sin(state.time * 0.7) * 150;
      p.y = 590 + Math.sin(state.time * 1.3) * 12;
      p.tilt = Math.cos(state.time * 0.7) * 0.12;
    }
    return events;
  }

  reset();
  return { state, reset, step, startWave, showBanner };
}
