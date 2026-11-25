// The sides of a screen, and where a tail can stick out of them.
import type { Rectangle } from 'electron';

export const TAIL = { w: 96, h: 96 };
export type Away = 'no' | 'tucked' | 'hidden';
export type Side = 'left' | 'right';
/** `x` and `y` are on screen, where the tail meets the edge. */
export interface Spot { side: Side; x: number; y: number }

type Point = { x: number; y: number };

/** The nearest place on either vertical edge. */
export function spotNear(p: Point, a: Rectangle, side: Side = p.x < a.x + a.width / 2 ? 'left' : 'right'): Spot {
  const half = TAIL.h / 2;
  return { side, x: side === 'left' ? a.x : a.x + a.width, y: Math.round(Math.max(a.y + half, Math.min(a.y + a.height - half, p.y))) };
}

/** Whether something let go of here was pushed against a side of the screen. */
export const atSide = (p: Point, bounds: Rectangle): boolean => p.x <= bounds.x + 3 || p.x >= bounds.x + bounds.width - 4;
