// Where the pet is when it is not out: napping past the edge of the screen with its tail showing, or hidden.
import { screen, type BrowserWindow, type Rectangle } from 'electron';
import { spotNear, TAIL, type Spot } from './edge.ts';

export class Tail {
  spot: Spot;
  private win: BrowserWindow;
  private tell: (channel: string, ...a: unknown[]) => void;
  private drag: NodeJS.Timeout | undefined;

  constructor(win: BrowserWindow, tell: (channel: string, ...a: unknown[]) => void, spot: Spot) {
    this.win = win;
    this.tell = tell;
    this.spot = spot;
    this.settle();
  }

  area(): Rectangle { return screen.getDisplayNearestPoint({ x: Math.round(this.spot.x) + (this.spot.side === 'left' ? 1 : -1), y: Math.round(this.spot.y) }).workArea; }

  /** Back against the edge, after the screens have changed. */
  settle(): void { this.put(spotNear(this.spot, this.area(), this.spot.side)); }

  put(s: Spot): void {
    this.spot = s;
    if (this.win.isDestroyed()) return;
    this.win.setBounds({ x: Math.round(s.side === 'left' ? s.x : s.x - TAIL.w), y: Math.round(s.y - TAIL.h / 2), width: TAIL.w, height: TAIL.h });
    this.tell('side', s.side);
  }

  startDrag(): void {
    clearInterval(this.drag);
    const c = screen.getCursorScreenPoint();
    const off = this.spot.y - c.y;
    this.drag = setInterval(() => {
      const p = screen.getCursorScreenPoint();
      // The screen under the cursor, so it can be taken to another one.
      this.put(spotNear({ x: p.x, y: p.y + off }, screen.getDisplayNearestPoint(p).workArea));
    }, 16);
  }

  endDrag(): void { clearInterval(this.drag); }
}
