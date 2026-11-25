// Where the pet stands. Holds the screen position of its feet and keeps the window around them.
import { screen, type BrowserWindow, type Rectangle } from 'electron';

export const WIN = { w: 300, h: 420 };
export const PET = { w: 150, h: 190 };
const SPEED = 110;
const FRAME = 33;

export class Body {
  x = 0;
  y = 0;
  flip = false;
  dragging = false;
  private walk: { x: number; y: number; timer: NodeJS.Timeout; done?: () => void } | null = null;
  private drag: NodeJS.Timeout | undefined;
  private bubble: Rectangle | null = null;
  private win: BrowserWindow;
  private tell: (channel: string, ...a: unknown[]) => void;

  constructor(win: BrowserWindow, tell: (channel: string, ...a: unknown[]) => void, at: { x: number; y: number } | null) {
    this.win = win;
    this.tell = tell;
    const a = screen.getPrimaryDisplay().workArea;
    this.x = at?.x ?? a.x + a.width - 160;
    this.y = at?.y ?? a.y + a.height;
    this.settle();
  }

  area(): Rectangle { return screen.getDisplayNearestPoint({ x: Math.round(this.x), y: Math.round(this.y) }).workArea; }

  get walking(): boolean { return this.walk !== null; }

  /** Pulls the feet on screen and picks which side the bubble goes. */
  settle(): void {
    const a = this.area();
    this.x = Math.max(a.x + 60, Math.min(a.x + a.width - 60, this.x));
    this.y = Math.max(a.y + PET.h, Math.min(a.y + a.height, this.y));
    this.flip = this.y - WIN.h < a.y;
    this.place();
  }

  place(): void {
    if (this.win.isDestroyed()) return;
    const top = this.flip ? this.y - PET.h : this.y - WIN.h;
    this.win.setBounds({ x: Math.round(this.x - WIN.w / 2), y: Math.round(top), width: WIN.w, height: WIN.h });
    const a = this.area();
    const over = Math.max(0, a.x - (this.x - WIN.w / 2)) - Math.max(0, this.x + WIN.w / 2 - (a.x + a.width));
    this.tell('layout', { flip: this.flip, shift: Math.round(over) });
    this.reshape();
  }

  home(): void {
    const a = this.area();
    this.goTo(a.x + a.width - 160, a.y + a.height);
  }

  goTo(x: number, y = this.y, done?: () => void): void {
    this.halt();
    const a = this.area();
    const tx = Math.max(a.x + 60, Math.min(a.x + a.width - 60, x));
    const ty = Math.max(a.y + PET.h, Math.min(a.y + a.height, y));
    this.walk = { x: tx, y: ty, done, timer: setInterval(() => this.step(), FRAME) };
    this.tell('walk', Math.sign(tx - this.x));
  }

  private step(): void {
    const w = this.walk!;
    const dx = w.x - this.x, dy = w.y - this.y, d = Math.hypot(dx, dy), step = (SPEED * FRAME) / 1000;
    if (d <= step) {
      this.x = w.x;
      this.y = w.y;
      this.halt();
      this.settle();
      w.done?.();
    } else {
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
      this.place();
    }
  }

  halt(): void {
    if (!this.walk) return;
    clearInterval(this.walk.timer);
    this.walk = null;
    this.tell('walk', 0);
  }

  startDrag(): void {
    this.endDrag();
    this.halt();
    this.dragging = true;
    const c = screen.getCursorScreenPoint();
    const ox = this.x - c.x, oy = this.y - c.y;
    this.drag = setInterval(() => {
      const p = screen.getCursorScreenPoint();
      if (p.x + ox === this.x && p.y + oy === this.y) return;
      this.x = p.x + ox;
      this.y = p.y + oy;
      this.place();
    }, 16);
  }

  endDrag(): void {
    clearInterval(this.drag);
    if (!this.dragging) return;
    this.dragging = false;
    this.settle();
  }

  setBubble(r: Rectangle | null): void { this.bubble = r; this.reshape(); }

  // Linux cannot forward mouse moves through a window, so its input area is cut to fit instead.
  private reshape(): void {
    if (process.platform !== 'linux') return;
    const pet = { x: (WIN.w - PET.w) / 2, y: this.flip ? 0 : WIN.h - PET.h, width: PET.w, height: PET.h };
    this.win.setShape(this.bubble ? [pet, this.bubble] : [pet]);
  }
}
