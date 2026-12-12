// Pointer and keyboard input. Hit-tests the button registry render.js
// rebuilt this frame and forwards intents to the game's action handler.

import { buttons } from './render.js';
import { VIEW } from './config.js';

export function attachInput(canvas, onAction, onKey) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW.w / rect.width),
      y: (event.clientY - rect.top) * (VIEW.h / rect.height),
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toGameCoords(event);
    // Later buttons were drawn on top, so test in reverse order.
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        onAction(b.action, b.data);
        return;
      }
    }
    onAction('background', null);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    onKey(event.key.toLowerCase());
  });
}
