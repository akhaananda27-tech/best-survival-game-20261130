// Emberfall — keyboard and mouse. WASD or arrows walk, a click swings the axe where
// the pointer is (or walks toward the click when it is far away), E eats a berry,
// B raises a campfire, N raises a shelter, P or Escape pauses.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let click = null;
  let actions = 0;

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyOf(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!event.repeat) {
      if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
      if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
      if (key === 'e') actions |= 4;
      if (key === 'b') actions |= 8;
      if (key === 'n') actions |= 16;
    }
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyOf(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    return { x, y };
  }

  // A click is handed back raw, in canvas pixels; the game decides whether it hit
  // a HUD button or the world itself.
  function takeClickPoint() {
    if (!click) return null;
    const point = click;
    click = null;
    return point;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { direction, takeClickPoint, takeActions };
}
