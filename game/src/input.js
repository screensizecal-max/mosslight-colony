// input.js — keyboard and pointer input for Mosslight Colony.
// Pointer coordinates are converted into the canvas's own 1280x720 space,
// so clicks land on the same tile whatever size the page shows the canvas at.
export function createInput(canvas) {
  const pointer = { x: 0, y: 0, inside: false };
  const handlers = { click: null, move: null, key: null, contextmenu: null };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvas(event);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
    if (handlers.move) handlers.move(p.x, p.y);
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toCanvas(event);
    pointer.x = p.x;
    pointer.y = p.y;
    if (handlers.click) handlers.click(p.x, p.y, event.button);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (handlers.contextmenu) handlers.contextmenu();
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (handlers.key) handlers.key(event.code, event.key);
  });

  return {
    pointer,
    onClick(fn) { handlers.click = fn; },
    onMove(fn) { handlers.move = fn; },
    onKey(fn) { handlers.key = fn; },
    onContextMenu(fn) { handlers.contextmenu = fn; },
  };
}
