// CINDERREACH input: keyboard, mouse and pointer state, translated into
// world coordinates through the camera. The game reads this, never the DOM
// events directly, so playtests can drive it the same way a player does.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // keys pressed since last consume (edge-triggered)
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    canvas,
  };

  const keyName = (e) => {
    if (e.key === ' ') return 'Space';
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  };

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(k);
      input.pressed.add(k);
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(keyName(e)));
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });

  return input;
}

// Edge-triggered: true once per physical press.
export function wasPressed(input, key) {
  return input.pressed.has(key);
}

// Movement vector from WASD / arrows, normalised.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

// Clear edge-triggered state at the end of each frame.
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

// Convert a screen point to world coordinates through the camera.
export function screenToWorld(camera, sx, sy) {
  return { x: sx + camera.x, y: sy + camera.y };
}
