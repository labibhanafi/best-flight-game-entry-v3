// Keyboard + mouse input. Arrows/WASD fly the plane, Shift/Ctrl work the
// throttle, drag steers like a yoke, wheel trims throttle, A toggles the
// autopilot, P pauses, R restarts, G toggles the gear.
export function newControls() {
  return {
    keys: {},
    mouseDown: false,
    mouseDX: 0,
    mouseDY: 0,
    wheel: 0,
    onKey: null, // (code) => void, set by main.js for one-shot keys
  };
}

export function attachControls(controls, canvas) {
  const down = (e) => {
    controls.keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (controls.onKey) controls.onKey(e.code);
  };
  const up = (e) => {
    controls.keys[e.code] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousedown', (e) => {
    controls.mouseDown = true;
    controls.mouseDX = 0;
    controls.mouseDY = 0;
  });
  window.addEventListener('mouseup', () => {
    controls.mouseDown = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (!controls.mouseDown) return;
    controls.mouseDX += e.movementX || 0;
    controls.mouseDY += e.movementY || 0;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    controls.wheel += e.deltaY > 0 ? -1 : 1;
  }, { passive: false });
  window.addEventListener('blur', () => {
    controls.keys = {};
    controls.mouseDown = false;
  });
}

// Turn the raw input state into a stepFlight input for this frame.
// The mouse drag is a yoke: it decays each frame so the plane recentres.
export function readStick(controls) {
  const k = controls.keys;
  let pitch = 0;
  let roll = 0;
  let throttle = 0;
  if (k.ArrowUp || k.KeyW) pitch += 1;
  if (k.ArrowDown || k.KeyS) pitch -= 1;
  if (k.ArrowLeft) roll -= 1;
  if (k.ArrowRight || k.KeyD) roll += 1;
  if (k.KeyQ) roll -= 1;
  if (k.KeyE) roll += 1;
  if (k.ShiftLeft || k.ShiftRight) throttle += 1;
  if (k.ControlLeft || k.ControlRight) throttle -= 1;
  if (controls.mouseDown) {
    roll += Math.max(-1, Math.min(1, controls.mouseDX / 120));
    pitch -= Math.max(-1, Math.min(1, controls.mouseDY / 120));
  }
  if (controls.wheel !== 0) {
    throttle += controls.wheel * 0.08;
    controls.wheel = 0;
  }
  controls.mouseDX *= 0.82;
  controls.mouseDY *= 0.82;
  return { pitch, roll, throttle, throttleSet: null, gear: null };
}
