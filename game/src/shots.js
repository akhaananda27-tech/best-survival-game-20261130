// Emberfall — the screenshot scenes behind ?shot=day|night|build|dawn. Each one plays
// the real rules forward from a fresh seeded world, steered by a simple autopilot:
// walk to the nearest tree, rock or bush and work it, raise a campfire once there is
// wood and stone for it, stand by the fire when the wolves come, and swing at anything
// that gets close. The frame is what a short game really looks like, and the same seed
// always gives the same frame.
import { DAY_FRACTION, DAY_LENGTH, PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** The nearest thing worth working, or null when the clearing is bare. */
function nearestWorkable(state) {
  let best = null;
  let bestDist = Infinity;
  for (const list of [state.trees, state.rocks, state.bushes]) {
    for (const item of list) {
      if (item.regrow > 0) continue;
      const d = Math.hypot(item.x - state.player.x, item.y - state.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
  }
  return best === null ? null : { item: best, dist: bestDist };
}

function nearestWolf(state) {
  let best = null;
  let bestDist = Infinity;
  for (const wolf of state.wolves) {
    const d = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  return best === null ? null : { wolf: best, dist: bestDist };
}

/** One autopilot decision for this step: where to walk, whether to swing or build. */
function autopilot(world) {
  const state = world.state;
  const player = state.player;
  const input = { moveX: 0, moveY: 0, swing: false, eat: false, buildCampfire: false, buildShelter: false };
  const wolfNear = nearestWolf(state);
  const night = world.isNight();

  // At night the fire comes first: run for it, swinging only at a wolf already
  // biting, and once there hold the ground and fight whatever closes in.
  if (night && state.campfires.length > 0) {
    const fire = state.campfires[0];
    const dx = fire.x - player.x;
    const dy = fire.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 120) {
      if (wolfNear && wolfNear.dist < 60) {
        const wx = wolfNear.wolf.x - player.x;
        const wy = wolfNear.wolf.y - player.y;
        const wd = Math.hypot(wx, wy) || 1;
        player.faceX = wx / wd;
        player.faceY = wy / wd;
        input.swing = true;
      } else {
        input.moveX = dx / dist;
        input.moveY = dy / dist;
      }
      return input;
    }
    if (wolfNear && wolfNear.dist < PLAYER.reach + 60) {
      const wx = wolfNear.wolf.x - player.x;
      const wy = wolfNear.wolf.y - player.y;
      const wd = Math.hypot(wx, wy) || 1;
      player.faceX = wx / wd;
      player.faceY = wy / wd;
      input.swing = true;
      return input;
    }
    if (wolfNear) {
      const wx = wolfNear.wolf.x - player.x;
      const wy = wolfNear.wolf.y - player.y;
      const wd = Math.hypot(wx, wy) || 1;
      player.faceX = wx / wd;
      player.faceY = wy / wd;
    }
    return input;
  }
  // A wolf at arm's length gets the axe.
  if (wolfNear && wolfNear.dist < PLAYER.reach + 60) {
    const dx = wolfNear.wolf.x - player.x;
    const dy = wolfNear.wolf.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    player.faceX = dx / d;
    player.faceY = dy / d;
    input.swing = true;
    return input;
  }
  // Raise a campfire as soon as the pockets allow, then a shelter.
  if (state.campfires.length === 0 && state.inventory.wood >= 5 && state.inventory.stone >= 3) {
    input.buildCampfire = true;
    return input;
  }
  if (state.campfires.length > 0 && state.shelters.length === 0 && state.inventory.wood >= 8 && state.inventory.stone >= 2) {
    input.buildShelter = true;
    return input;
  }
  // Walk to the nearest workable thing and swing at it.
  const work = nearestWorkable(state);
  if (work) {
    const dx = work.item.x - player.x;
    const dy = work.item.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    if (work.dist > 62) {
      input.moveX = dx / d;
      input.moveY = dy / d;
    } else {
      player.faceX = dx / d;
      player.faceY = dy / d;
      input.swing = true;
    }
    return input;
  }
  return input;
}

// Walk the player toward a point, up to maxSeconds, without gathering or fighting:
// used to bring the built campfire and shelter back into frame for a screenshot.
function walkTo(world, x, y, maxSeconds) {
  const steps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const player = world.state.player;
    const dx = x - player.x;
    const dy = y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 50 || world.state.gameOver) break;
    world.step(SAMPLE, { moveX: dx / dist, moveY: dy / dist, swing: false, eat: false, buildCampfire: false, buildShelter: false }, false);
  }
}

function simulate(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.gameOver) break;
    world.step(SAMPLE, autopilot(world), false);
  }
}

// Simulate forward until the clock reads `target` seconds (the world starts at 8).
function simulateUntil(world, target) {
  simulate(world, Math.max(0, target - world.state.time));
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Names: day, night, build, dawn; anything else is the title scene.
 */
export function stageShot(name, world) {
  world.reset(20261130);
  if (name === 'day') {
    // Mid-morning, mid-chop: the axe is already swinging at a pine.
    simulateUntil(world, 30);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    // Gather through the day, raise the fire, then run back to it as the wolves
    // close in: a few seconds into the night the fight is at the fire, not out
    // in the dark.
    simulateUntil(world, DAY_LENGTH * DAY_FRACTION + 8);
    return { screen: SCREEN_PLAY, best: 1 };
  }
  if (name === 'build') {
    // Dusk, fire lit and shelter up, pockets still full of the day's work. The
    // autopilot wanders off to gather, so walk back to the fire for the frame —
    // the shelter stands a few steps from it.
    simulateUntil(world, DAY_LENGTH * 0.56);
    // Make sure the fire and the shelter are both standing for this frame.
    if (world.state.campfires.length === 0 && world.state.inventory.wood >= 5) {
      world.step(STEP, { moveX: 0, moveY: 0, swing: false, eat: false, buildCampfire: true, buildShelter: false }, false);
    }
    if (world.state.shelters.length === 0 && world.state.inventory.wood >= 8) {
      world.step(STEP, { moveX: 0, moveY: 0, swing: false, eat: false, buildCampfire: false, buildShelter: true }, false);
    }
    if (world.state.campfires.length > 0) {
      walkTo(world, world.state.campfires[0].x, world.state.campfires[0].y, 20);
    }
    return { screen: SCREEN_PLAY, best: 1 };
  }
  if (name === 'dawn') {
    // First light of day 2, the night survived, the fire still burning.
    simulateUntil(world, DAY_LENGTH + 6);
    return { screen: SCREEN_PLAY, best: 1 };
  }
  simulate(world, 5);
  return { screen: SCREEN_TITLE, best: 0 };
}
