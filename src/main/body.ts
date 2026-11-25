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
  onPlace: () => void = () => {};
  /** Size, where 1 is an ordinary pet. The window may stay larger for a moment while it shrinks. */
  scale = 1;
  private room = 1;
  private shrink: NodeJS.Timeout | undefined;
  dragging = false;
  private walk: { x: number; y: number; pace: number; free?: boolean; timer: NodeJS.Timeout; done?: () => void } | null = null;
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

  get tall(): number { return PET.h * this.scale; }

  /** The scale at which the pet fills the screen. Drawings use about two thirds of their height. */
  get limit(): number { return Math.max(1, this.area().height / (PET.h * 0.66)); }

  private size(): { w: number; h: number } {
    if (this.room <= 1) return WIN;
    return { w: Math.round(Math.min(WIN.w * this.room, this.area().width * 1.4)), h: Math.round(Math.min(this.area().height, PET.h * this.room + WIN.h - PET.h)) };
  }

  setScale(k: number): void {
    k = Math.min(k, this.limit);
    if (Math.abs(k - this.scale) < 0.01) return;
    this.scale = k;
    clearTimeout(this.shrink);
    this.room = Math.max(this.room, k);
    this.shrink = setTimeout(() => { this.room = this.scale; this.settle(); }, 900);
    this.settle();
  }

  get walking(): boolean { return this.walk !== null; }

  /** Pulls the feet on screen and picks which side the bubble goes. */
  settle(): void {
    const a = this.area();
    this.x = Math.max(a.x + 60, Math.min(a.x + a.width - 60, this.x));
    this.y = Math.min(a.y + a.height, Math.max(a.y + this.tall, this.y));
    this.flip = this.room <= 1 && this.y - WIN.h < a.y;
    this.place();
  }

  place(): void {
    if (this.win.isDestroyed()) return;
    const { w, h } = this.size();
    const top = this.flip ? this.y - PET.h : this.y - h;
    this.win.setBounds({ x: Math.round(this.x - w / 2), y: Math.round(top), width: w, height: h });
    const a = this.area();
    const over = Math.max(0, a.x - (this.x - WIN.w / 2)) - Math.max(0, this.x + WIN.w / 2 - (a.x + a.width));
    this.tell('layout', { flip: this.flip, shift: Math.round(over), scale: this.scale, lift: Math.round(Math.min(this.tall + 6, h - 225)) });
    this.reshape();
    this.onPlace();
  }

  home(): void {
    const a = this.area();
    this.goTo(a.x + a.width - 160, a.y + a.height);
  }

  goTo(x: number, y = this.y, done?: () => void, pace = 1): void {
    this.halt();
    const a = this.area();
    const tx = Math.max(a.x + 60, Math.min(a.x + a.width - 60, x));
    const ty = Math.min(a.y + a.height, Math.max(a.y + this.tall, y));
    this.walk = { x: tx, y: ty, pace, done, timer: setInterval(() => this.step(), FRAME) };
    this.tell('walk', Math.sign(tx - this.x));
  }

  /** Straight sideways past the edge of the screen, or back in from it. */
  stroll(x: number, done: () => void): void {
    this.halt();
    this.walk = { x, y: this.y, pace: 0.9, free: true, done, timer: setInterval(() => this.step(), FRAME) };
    this.tell('walk', Math.sign(x - this.x));
  }

  private step(): void {
    const w = this.walk!;
    const dx = w.x - this.x, dy = w.y - this.y, d = Math.hypot(dx, dy), step = (SPEED * w.pace * FRAME) / 1000;
    if (d <= step) {
      this.x = w.x;
      this.y = w.y;
      this.halt();
      if (w.free) this.place(); else this.settle();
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
    const { w, h } = this.size();
    if (this.room > 1) {
      // Too big to cut out: let clicks through, except while there is a bubble to answer.
      this.win.setShape([{ x: 0, y: 0, width: w, height: h }]);
      this.win.setIgnoreMouseEvents(!this.bubble);
      return;
    }
    this.win.setIgnoreMouseEvents(false);
    const pet = { x: (WIN.w - PET.w) / 2, y: this.flip ? 0 : WIN.h - PET.h, width: PET.w, height: PET.h };
    this.win.setShape(this.bubble ? [pet, this.bubble] : [pet]);
  }
}
