// Emberfall — the world: one clearing in a pine forest, and everything that lives in
// it. The player gathers wood, stone and berries, builds a campfire and a shelter, and
// survives the wolves that come with the night. Time runs on a fixed clock: a day is
// DAY_LENGTH seconds, the last stretch of it night.
import {
  COSTS,
  DAY_FRACTION,
  DAY_LENGTH,
  GATHER,
  NIGHTS_TO_WIN,
  PLAYER,
  STEP,
  VITALS,
  WOLF,
  WORLD_HEIGHT,
  WORLD_SEED_DEFAULT,
  WORLD_WIDTH,
} from './config.js';

import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_BUILD = 4;
export const EVENT_EAT = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

const CLEARING = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: 260 };

function farFromClearing(x, y) {
  const dx = x - CLEARING.x;
  const dy = y - CLEARING.y;
  return Math.hypot(dx, dy) > CLEARING.radius;
}

export function createWorld(seed) {
  // The generator is rebuilt from the seed on every reset, so one seed always
  // grows the same clearing — screenshots and replays are reproducible.
  let random = createRandom(seed);
  const state = {
    time: 0,
    day: 1,
    seed: 0,
    player: null,
    inventory: { wood: 0, stone: 0, berries: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    campfires: [],
    shelters: [],
    wolves: [],
    particles: [],
    floats: [],
    score: 0,
    gathered: 0,
    built: 0,
    wolvesDrivenOff: 0,
    gameOver: false,
    won: false,
    nightSpawnedForDay: 0,
    message: '',
    messageTimer: 0,
  };

  function scatter(count, minGap, place) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = random.range(90, WORLD_WIDTH - 90);
      const y = random.range(90, WORLD_HEIGHT - 90);
      if (!farFromClearing(x, y) && random.next() < 0.85) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) continue;
      const item = place(x, y);
      placed.push(item);
    }
    return placed;
  }

  function growWorld(seed) {
    state.seed = seed;
    state.time = 8;
    state.day = 1;
    state.player = {
      x: CLEARING.x,
      y: CLEARING.y + 40,
      faceX: 0,
      faceY: -1,
      hp: VITALS.maxHealth,
      hunger: VITALS.maxHunger,
      swingTimer: 0,
      swingCooldown: 0,
      hurtTimer: 0,
      walkPhase: 0,
      moving: false,
    };
    state.inventory = { wood: 0, stone: 0, berries: 2 };
    state.trees = scatter(46, 110, (x, y) => ({
      kind: KIND_TREE, x, y, hits: GATHER.treeHits, maxHits: GATHER.treeHits,
      regrow: 0, sway: random.range(0, Math.PI * 2), size: random.range(0.85, 1.25),
    }));
    state.rocks = scatter(20, 130, (x, y) => ({
      kind: KIND_ROCK, x, y, hits: GATHER.rockHits, maxHits: GATHER.rockHits,
      regrow: 0, size: random.range(0.8, 1.3),
    }));
    state.bushes = scatter(18, 120, (x, y) => ({
      kind: KIND_BUSH, x, y, hits: GATHER.bushHits, maxHits: GATHER.bushHits,
      regrow: 0, size: random.range(0.9, 1.2),
    }));
    state.campfires = [];
    state.shelters = [];
    state.wolves = [];
    state.particles = [];
    state.floats = [];
    state.score = 0;
    state.gathered = 0;
    state.built = 0;
    state.wolvesDrivenOff = 0;
    state.gameOver = false;
    state.won = false;
    state.nightSpawnedForDay = 0;
    state.message = '';
    state.messageTimer = 0;
  }

  function reset(seed) {
    random = createRandom(seed >>> 0);
    growWorld(seed >>> 0);
  }

  function dayFraction() {
    return (state.time % DAY_LENGTH) / DAY_LENGTH;
  }

  function isNight() {
    return dayFraction() >= DAY_FRACTION;
  }

  function daylight() {
    // 1 at noon, 0 in deep night, with a soft dawn and dusk.
    const f = dayFraction();
    if (f < 0.08) return 0.25 + (f / 0.08) * 0.75;
    if (f < DAY_FRACTION - 0.08) return 1;
    if (f < DAY_FRACTION) return 1 - ((f - (DAY_FRACTION - 0.08)) / 0.08) * 0.85;
    if (f < DAY_FRACTION + 0.08) return 0.15 - ((f - DAY_FRACTION) / 0.08) * 0.15;
    if (f < 0.94) return 0;
    return ((f - 0.94) / 0.06) * 0.25;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.4, speed);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 30,
        life: random.range(0.35, 0.8), maxLife: 0.8, color, size: random.range(2.5, 5.5),
      });
    }
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  function say(message) {
    state.message = message;
    state.messageTimer = 3;
  }

  function nearestResource(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const list of [state.trees, state.rocks, state.bushes]) {
      for (const item of list) {
        if (item.regrow > 0) continue;
        const d = Math.hypot(item.x - x, item.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
    }
    return best;
  }

  function nearestWolf(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const wolf of state.wolves) {
      const d = Math.hypot(wolf.x - x, wolf.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = wolf;
      }
    }
    return best;
  }

  function gather(item) {
    item.hits -= 1;
    if (item.kind === KIND_TREE) {
      burst(item.x, item.y - 30, '#8a6b3f', 6, 90);
      if (item.hits <= 0) {
        item.hits = item.maxHits;
        item.regrow = GATHER.regrowSeconds;
        state.inventory.wood += GATHER.treeWood;
        state.gathered += GATHER.treeWood;
        floatText(item.x, item.y - 70, `+${GATHER.treeWood} wood`, '#ffd27a');
        burst(item.x, item.y - 40, '#7fae5a', 10, 130);
      }
    } else if (item.kind === KIND_ROCK) {
      burst(item.x, item.y - 12, '#9aa3ad', 6, 80);
      if (item.hits <= 0) {
        item.hits = item.maxHits;
        item.regrow = GATHER.regrowSeconds;
        state.inventory.stone += GATHER.rockStone;
        state.gathered += GATHER.rockStone;
        floatText(item.x, item.y - 40, `+${GATHER.rockStone} stone`, '#cfd6dd');
        burst(item.x, item.y - 16, '#b9c2ca', 10, 120);
      }
    } else {
      burst(item.x, item.y - 14, '#e05252', 8, 80);
      item.hits = item.maxHits;
      item.regrow = GATHER.regrowSeconds;
      state.inventory.berries += GATHER.bushBerries;
      state.gathered += GATHER.bushBerries;
      floatText(item.x, item.y - 44, `+${GATHER.bushBerries} berries`, '#ff7b7b');
    }
    return EVENT_GATHER;
  }

  function swingAt(player) {
    const px = player.x + player.faceX * 46;
    const py = player.y + player.faceY * 46;
    const wolf = nearestWolf(px, py, PLAYER.reach);
    if (wolf) {
      wolf.hp -= PLAYER.wolfDamage;
      wolf.hitTimer = 0.3;
      wolf.x += player.faceX * 26;
      wolf.y += player.faceY * 26;
      burst(wolf.x, wolf.y - 10, '#ff6b5e', 8, 140);
      if (wolf.hp <= 0) {
        state.wolves = state.wolves.filter((w) => w !== wolf);
        state.wolvesDrivenOff += 1;
        state.score += 15;
        floatText(wolf.x, wolf.y - 40, 'Wolf driven off! +15', '#ffd27a');
      }
      return EVENT_GATHER;
    }
    const item = nearestResource(px, py, PLAYER.reach);
    if (item) return gather(item);
    return EVENT_NONE;
  }

  function tryBuildCampfire(player) {
    if (state.inventory.wood < COSTS.campfireWood || state.inventory.stone < COSTS.campfireStone) {
      say(`Campfire needs ${COSTS.campfireWood} wood + ${COSTS.campfireStone} stone`);
      return EVENT_NONE;
    }
    state.inventory.wood -= COSTS.campfireWood;
    state.inventory.stone -= COSTS.campfireStone;
    const fx = player.x + player.faceX * 70;
    const fy = player.y + player.faceY * 70;
    state.campfires.push({ x: fx, y: fy, flame: 0 });
    state.built += 1;
    state.score += 20;
    burst(fx, fy - 10, '#ffb347', 16, 120);
    floatText(fx, fy - 50, 'Campfire built! +20', '#ffd27a');
    say('The fire keeps the wolves back — and warms you.');
    return EVENT_BUILD;
  }

  function tryBuildShelter(player) {
    if (state.inventory.wood < COSTS.shelterWood || state.inventory.stone < COSTS.shelterStone) {
      say(`Shelter needs ${COSTS.shelterWood} wood + ${COSTS.shelterStone} stone`);
      return EVENT_NONE;
    }
    state.inventory.wood -= COSTS.shelterWood;
    state.inventory.stone -= COSTS.shelterStone;
    const sx = player.x + player.faceX * 90;
    const sy = player.y + player.faceY * 90;
    state.shelters.push({ x: sx, y: sy });
    state.built += 1;
    state.score += 25;
    burst(sx, sy - 20, '#a9805a', 14, 110);
    floatText(sx, sy - 60, 'Shelter built! +25', '#ffd27a');
    say('Shelter built — rest inside it to heal.');
    return EVENT_BUILD;
  }

  function spawnNightWolves() {
    const count = Math.min(WOLF.spawnPerNight + Math.floor(state.day / 2), 6);
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const dist = random.range(620, 780);
      state.wolves.push({
        x: state.player.x + Math.cos(angle) * dist,
        y: state.player.y + Math.sin(angle) * dist,
        hp: WOLF.hp,
        biteCooldown: random.range(0, 0.8),
        hitTimer: 0,
        phase: random.range(0, Math.PI * 2),
      });
    }
    say('Night falls — wolves are coming. Stay by the fire!');
  }

  function stepWolves(dt) {
    const player = state.player;
    for (const wolf of state.wolves) {
      wolf.phase += dt * 6;
      wolf.hitTimer = Math.max(0, wolf.hitTimer - dt);
      wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const dist = Math.hypot(dx, dy) || 1;
      let speed = WOLF.speed;
      if (wolf.hitTimer > 0) speed = 40;
      // A lit campfire holds a wolf at bay unless it is already close to the player.
      let keepAway = null;
      for (const fire of state.campfires) {
        const fd = Math.hypot(fire.x - wolf.x, fire.y - wolf.y);
        if (fd < WOLF.campfireKeepAway && dist > 130) keepAway = fire;
      }
      let vx;
      let vy;
      if (keepAway) {
        const kx = wolf.x - keepAway.x;
        const ky = wolf.y - keepAway.y;
        const kd = Math.hypot(kx, ky) || 1;
        vx = (kx / kd) * speed * 0.7;
        vy = (ky / kd) * speed * 0.7;
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
      // A wolf closes in to bite, but never climbs inside the player.
      if (dist > PLAYER.radius + WOLF.radius + 6) {
        wolf.x += vx * dt;
        wolf.y += vy * dt;
      }
      wolf.x = Math.max(40, Math.min(WORLD_WIDTH - 40, wolf.x));
      wolf.y = Math.max(40, Math.min(WORLD_HEIGHT - 40, wolf.y));
      if (dist < PLAYER.radius + WOLF.radius + 6 && wolf.biteCooldown <= 0) {
        wolf.biteCooldown = VITALS.wolfBiteCooldown;
        player.hp -= VITALS.wolfBiteDamage;
        player.hurtTimer = 0.5;
        burst(player.x, player.y - 10, '#ff5a4e', 10, 150);
        floatText(player.x, player.y - 52, `-${VITALS.wolfBiteDamage} HP`, '#ff6b5e');
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);
  }

  function step(dt, input, demo) {
    let events = EVENT_NONE;
    const player = state.player;
    if (!player || state.gameOver) return events;

    state.time += dt;
    const newDay = Math.floor(state.time / DAY_LENGTH) + 1;
    if (newDay !== state.day) {
      state.day = newDay;
      state.score += 50;
      if (state.day > NIGHTS_TO_WIN && !state.won) {
        state.won = true;
        events |= EVENT_WIN;
        say(`You survived ${NIGHTS_TO_WIN} nights in the Emberfall wilds!`);
      } else {
        say(`Day ${state.day} — the sun rises over the clearing.`);
      }
    }

    const night = isNight();
    if (night && state.nightSpawnedForDay !== state.day && !demo) {
      state.nightSpawnedForDay = state.day;
      spawnNightWolves();
    }
    if (!night && state.wolves.length > 0 && dayFraction() < 0.05) {
      state.wolves = [];
    }

    // Movement, with trunks and boulders in the way.
    let mx = input.moveX || 0;
    let my = input.moveY || 0;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    player.moving = mag > 0.1;
    if (player.moving) {
      player.faceX = mx;
      player.faceY = my;
      player.walkPhase += dt * 11;
      const nx = player.x + mx * PLAYER.speed * dt;
      const ny = player.y + my * PLAYER.speed * dt;
      player.x = Math.max(40, Math.min(WORLD_WIDTH - 40, nx));
      player.y = Math.max(40, Math.min(WORLD_HEIGHT - 40, ny));
      for (const item of [...state.trees, ...state.rocks]) {
        if (item.regrow > 0) continue;
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius + 16;
        if (d < min && d > 0.01) {
          player.x = item.x + (dx / d) * min;
          player.y = item.y + (dy / d) * min;
        }
      }
    }

    // The axe swing.
    player.swingCooldown = Math.max(0, player.swingCooldown - dt);
    player.swingTimer = Math.max(0, player.swingTimer - dt);
    player.hurtTimer = Math.max(0, player.hurtTimer - dt);
    if (input.swing && player.swingCooldown <= 0 && !demo) {
      player.swingCooldown = PLAYER.swingSeconds;
      player.swingTimer = PLAYER.swingSeconds;
      events |= swingAt(player);
    }

    if (input.eat && !demo) {
      if (state.inventory.berries > 0) {
        state.inventory.berries -= 1;
        player.hunger = Math.min(VITALS.maxHunger, player.hunger + VITALS.berryHunger);
        player.hp = Math.min(VITALS.maxHealth, player.hp + VITALS.berryHealth);
        floatText(player.x, player.y - 52, `+${VITALS.berryHunger} hunger`, '#ff9d9d');
        burst(player.x, player.y - 20, '#ff8f8f', 6, 70);
        events |= EVENT_EAT;
      } else {
        say('No berries — pick some from a bush.');
      }
    }
    if (input.buildCampfire && !demo) events |= tryBuildCampfire(player);
    if (input.buildShelter && !demo) events |= tryBuildShelter(player);

    // Hunger, warmth, rest and starvation.
    if (!demo) {
      player.hunger = Math.max(0, player.hunger - VITALS.hungerPerSecond * dt);
      let heal = 0;
      for (const fire of state.campfires) {
        if (Math.hypot(fire.x - player.x, fire.y - player.y) < 190) heal += VITALS.campfireHealPerSecond;
      }
      for (const shelter of state.shelters) {
        if (Math.hypot(shelter.x - player.x, shelter.y - player.y) < 120) heal += VITALS.shelterHealPerSecond;
      }
      if (heal > 0 && player.hp < VITALS.maxHealth) {
        player.hp = Math.min(VITALS.maxHealth, player.hp + heal * dt);
      }
      if (player.hunger <= 0) {
        player.hp -= VITALS.starveHealthPerSecond * dt;
        if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
          floatText(player.x, player.y - 52, 'Starving…', '#ff6b5e');
        }
      }
    }

    if (!demo) stepWolves(dt);

    // Regrowth and particles.
    for (const list of [state.trees, state.rocks, state.bushes]) {
      for (const item of list) {
        if (item.regrow > 0) {
          item.regrow -= dt;
          if (item.regrow <= 0) {
            item.regrow = 0;
            item.hits = item.maxHits;
          }
        }
      }
    }
    for (const fire of state.campfires) fire.flame += dt;
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;

    if (player.hp <= 0 && !state.gameOver) {
      player.hp = 0;
      state.gameOver = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  growWorld(WORLD_SEED_DEFAULT);
  return { state, reset, step, dayFraction, isNight, daylight, KIND_TREE, KIND_ROCK, KIND_BUSH };
}

export { STEP };
