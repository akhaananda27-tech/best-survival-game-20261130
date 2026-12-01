// Emberfall — boot and the one loop. Input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused and
// game over. A click near the player swings the axe; a click further away walks there;
// the two build buttons at the bottom right raise a campfire or a shelter.
//
// ?seed=N fixes the world's pattern. ?shot=day|night|build|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP, VIEW_HEIGHT, VIEW_WIDTH, WORLD_SEED_DEFAULT } from './config.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { buildButtonRects, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : WORLD_SEED_DEFAULT;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let walkTarget = null;
  let wantSwing = false;
  let wantEat = false;
  let wantCampfire = false;
  let wantShelter = false;

  // The two build buttons, in canvas pixels — the same boxes the renderer draws.
  function buildButtons() {
    return buildButtonRects(ctx);
  }

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset(seed);
    walkTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, stone and berries before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const survived = Math.max(0, world.state.day - 1);
    if (survived > best) {
      best = survived;
      saveBest(best);
    }
    announce(`Game over. You survived ${survived} night${survived === 1 ? '' : 's'}. Score ${world.state.score}.`);
  }

  function handleClick() {
    const point = input.takeClickPoint();
    if (!point) return;
    for (const button of buildButtons()) {
      if (point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h) {
        if (button.key === 'campfire') wantCampfire = true;
        else wantShelter = true;
        return;
      }
    }
    const player = world.state.player;
    const target = renderer.toWorld(point.x, point.y);
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 130) {
      player.faceX = dx / (dist || 1);
      player.faceY = dy / (dist || 1);
      wantSwing = true;
      walkTarget = null;
    } else {
      walkTarget = target;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & 4) wantEat = true;
    if (actions & 8) wantCampfire = true;
    if (actions & 16) wantShelter = true;
    if (screen === SCREEN_PLAY) handleClick();
  }

  function stepInput() {
    const player = world.state.player;
    const dir = input.direction();
    let mx = dir.x;
    let my = dir.y;
    if ((mx !== 0 || my !== 0) && walkTarget) walkTarget = null;
    if (walkTarget && mx === 0 && my === 0) {
      const dx = walkTarget.x - player.x;
      const dy = walkTarget.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 24) {
        walkTarget = null;
      } else {
        mx = dx / dist;
        my = dy / dist;
      }
    }
    const events = world.step(STEP, {
      moveX: mx,
      moveY: my,
      swing: wantSwing,
      eat: wantEat,
      buildCampfire: wantCampfire,
      buildShelter: wantShelter,
    }, false);
    wantSwing = false;
    wantEat = false;
    wantCampfire = false;
    wantShelter = false;
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_WIN) announce(`You survived! ${world.state.message}`);
    else if (events & EVENT_HIT) announce(`A wolf bit you. ${Math.ceil(player.hp)} health left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) world.step(STEP, { moveX: 0, moveY: 0, swing: false, eat: false, buildCampfire: false, buildShelter: false }, true);
        else stepInput();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
