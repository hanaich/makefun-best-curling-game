// input.js — keyboard and mouse, translated into game intents. The mouse
// places the skip's broom (aim), the wheel and W/S set the weight, A/D pick
// the handle turn, SPACE delivers and then sweeps while held. Everything
// also works from the keyboard alone, and every button on screen is a
// clickable rectangle the renderer publishes each frame.

import { WEIGHT } from './config.js';

export function createInput(canvas, game) {
  const input = { mouseX: 640, mouseY: 360, mouseDown: false, sweepHeld: false, keys: new Set() };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x; input.mouseY = p.y;
    game.onMouseMove(p.x, p.y);
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouseDown = true;
    game.onMouseDown(p.x, p.y);
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    game.adjustWeight(event.deltaY < 0 ? 0.09 : -0.09);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(key);
    if (key === ' ') input.sweepHeld = true;
    game.onKey(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    input.keys.delete(key);
    if (key === ' ') input.sweepHeld = false;
  });

  // Held-key fine control, polled once per frame by the main loop.
  input.poll = (dt) => {
    if (input.keys.has('arrowleft') || input.keys.has('q')) game.nudgeAim(-0.14 * dt);
    if (input.keys.has('arrowright') || input.keys.has('e')) game.nudgeAim(0.14 * dt);
    if (input.keys.has('arrowup') || input.keys.has('w')) game.adjustWeight(1.5 * dt);
    if (input.keys.has('arrowdown') || input.keys.has('s')) game.adjustWeight(-1.5 * dt);
  };
  input.sweeping = () => input.sweepHeld || input.mouseDown;
  return input;
}

export function clampWeight(w) {
  return Math.max(WEIGHT.min, Math.min(WEIGHT.max, w));
}

// The sport's words for a release speed, shown on the weight meter.
export function weightLabel(w) {
  if (w < 5.35) return 'GUARD weight';
  if (w < 5.95) return 'soft draw';
  if (w < 6.85) return 'DRAW weight';
  if (w < 8.0) return 'firm draw / raise';
  if (w < 9.6) return 'TAKEOUT weight';
  return 'PEEL weight — heavy!';
}
