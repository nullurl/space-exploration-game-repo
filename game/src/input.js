// Keyboard and mouse input. Keys are tracked by code so WASD and arrows
// both work; a click on the canvas sets an autopilot waypoint in world
// coordinates (converted with the camera supplied by the game).

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 };
  let onAction = null; // called for Enter/Space/click (start, restart)
  let onRestart = null; // called for R

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') onAction?.();
    if (event.code === 'KeyR') onRestart?.();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.clicked = true;
    onAction?.();
  });

  function thrust() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  return {
    keys,
    mouse,
    thrust,
    braking() {
      return keys.has('Space');
    },
    setActionHandler(fn) {
      onAction = fn;
    },
    setRestartHandler(fn) {
      onRestart = fn;
    },
  };
}
