// Keyboard and mouse, read once a frame. Arrows or WASD steer, Space or a
// click dashes, P pauses, M mutes, Enter/Space confirms on the title and
// game-over screens. The mouse also steers: the scooter chases the pointer.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_DASH = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let pointerX = null;
  let pointerY = null;
  let pointerDown = false;

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 960,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ') actions |= ACTION_DASH;
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

  canvas.addEventListener('pointermove', (event) => {
    const p = toLocal(event);
    pointerX = p.x;
    pointerY = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLocal(event);
    pointerX = p.x;
    pointerY = p.y;
    pointerDown = true;
    actions |= ACTION_DASH | ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    pointerDown = false;
  });
  canvas.addEventListener('pointerleave', () => {
    pointerX = null;
    pointerY = null;
  });

  function axis(neg, pos) {
    return (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
  }

  return {
    // Steering: keys first; the pointer steers when no key is held.
    steer() {
      const kx = axis('arrowleft', 'arrowright') || axis('a', 'd');
      const ky = axis('arrowup', 'arrowdown') || axis('w', 's');
      if (kx !== 0 || ky !== 0) return { x: kx, y: ky, pointer: false };
      if (pointerX !== null && pointerY !== null) {
        return { x: pointerX, y: pointerY, pointer: true };
      }
      return { x: 0, y: 0, pointer: false };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      if (pointerDown) {
        // A held click keeps dashing on its cooldown; the world gates it.
        return taken | ACTION_DASH;
      }
      return taken;
    },
    dashPressed() {
      return keys.has(' ');
    },
  };
}
