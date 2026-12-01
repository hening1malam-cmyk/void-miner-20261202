// Keyboard and mouse, read once per frame. Movement is 8-way (WASD or arrows);
// the mouse steers the ship toward the cursor and aims the shots. Space or a
// held mouse button fires. Confirm / pause / restart are edge-triggered, so a
// held key never double-fires an action.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const KEY_UP = ['KeyW', 'ArrowUp'];
const KEY_DOWN = ['KeyS', 'ArrowDown'];
const KEY_LEFT = ['KeyA', 'ArrowLeft'];
const KEY_RIGHT = ['KeyD', 'ArrowRight'];

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  // Where the pointer is in logical field coordinates; null until the mouse moves.
  let mouseX = null;
  let mouseY = null;
  let mouseSeen = false;
  let mouseDown = false;
  // For the QA hooks: a scripted input overrides the real devices while set.
  let scripted = null;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') queued |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    if (event.code === 'KeyR') queued |= ACTION_RESTART;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const point = toField(event);
    mouseX = point.x;
    mouseY = point.y;
    mouseSeen = true;
  }

  function onMouseDown(event) {
    const point = toField(event);
    mouseX = point.x;
    mouseY = point.y;
    mouseSeen = true;
    mouseDown = true;
    if (event.button === 0) queued |= ACTION_CONFIRM;
  }

  function onMouseUp() {
    mouseDown = false;
  }

  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  return {
    /** Normalised 8-way move vector from the keys, or {x:0,y:0} when idle. */
    direction() {
      if (scripted) return { x: scripted.x, y: scripted.y };
      let x = 0;
      let y = 0;
      if (KEY_LEFT.some((code) => held.has(code))) x -= 1;
      if (KEY_RIGHT.some((code) => held.has(code))) x += 1;
      if (KEY_UP.some((code) => held.has(code))) y -= 1;
      if (KEY_DOWN.some((code) => held.has(code))) y += 1;
      if (x !== 0 && y !== 0) {
        const length = Math.hypot(x, y);
        x /= length;
        y /= length;
      }
      return { x, y };
    },

    /** True while Space or the mouse button is held down. */
    firing() {
      if (scripted) return scripted.fire;
      return held.has('Space') || mouseDown;
    },

    /** The aim point in field coordinates, or null when the mouse never moved. */
    aim() {
      if (scripted && scripted.aim) return { x: scripted.aim.x, y: scripted.aim.y };
      return mouseSeen ? { x: mouseX, y: mouseY } : null;
    },

    /** True when the pointer has moved at least once (mouse steering is live). */
    mouseActive() {
      if (scripted) return scripted.mouse;
      return mouseSeen;
    },

    /** The pointer position in field coordinates, or null when it never moved. */
    pointer() {
      return mouseSeen ? { x: mouseX, y: mouseY } : null;
    },

    /** Edge-triggered actions since the last call; reading clears them. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },

    /** QA hook: replace live devices with a scripted input, or pass null to restore them. */
    setScripted(value) {
      scripted = value;
    },
  };
}
