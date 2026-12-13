// Input: WASD/arrows step tile to tile (held keys keep walking), a mouse
// click pathfinds to any tile, Enter starts or descends. Touch swipes step.

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(canvas, handlers) {
  const held = new Set();
  let repeatTimer = 0;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' || event.code === 'Space') {
      handlers.onConfirm();
      event.preventDefault();
      return;
    }
    const dir = KEY_DIRS[event.code];
    if (!dir) return;
    event.preventDefault();
    handlers.onAnyInput();
    if (!held.has(event.code)) {
      held.add(event.code);
      handlers.onStep(dir[0], dir[1]);
      repeatTimer = 0;
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));

  canvas.addEventListener('pointerdown', (event) => {
    handlers.onAnyInput();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onClick(x, y);
  });

  let touchStart = null;
  canvas.addEventListener('touchstart', (event) => {
    touchStart = event.touches[0];
  }, { passive: true });
  canvas.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.clientX;
    const dy = touch.clientY - touchStart.clientY;
    touchStart = null;
    if (Math.hypot(dx, dy) < 24) return;
    handlers.onAnyInput();
    if (Math.abs(dx) > Math.abs(dy)) handlers.onStep(Math.sign(dx), 0);
    else handlers.onStep(0, Math.sign(dy));
  }, { passive: true });

  return {
    // Held keys repeat at a walking pace once per frame budget.
    poll(dt) {
      if (held.size === 0) return;
      repeatTimer += dt;
      if (repeatTimer < 0.16) return;
      repeatTimer = 0;
      const code = [...held].pop();
      const dir = KEY_DIRS[code];
      if (dir) handlers.onStep(dir[0], dir[1]);
    },
  };
}
