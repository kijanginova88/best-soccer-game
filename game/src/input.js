// Golden Hour Derby — input: keyboard movement plus mouse passing.
// Arrow keys / WASD move, Space shoots, X or click passes, Shift sprints.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.onAction = null; // (action) => void — 'start' | 'restart' | 'pass'
    this._canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === 'Enter' && this.onAction) this.onAction('start');
      if (e.key.toLowerCase() === 'x' && this.onAction) this.onAction('pass');
      if (e.key.toLowerCase() === 'm' && this.onAction) this.onAction('mute');
      if (e.key.toLowerCase() === 'p' && this.onAction) this.onAction('pause');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      if (this.onAction) this.onAction('click');
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  get sprint() {
    return this.keys.has('shift');
  }

  get shoot() {
    return this.keys.has(' ');
  }
}
