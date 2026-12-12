// Needs, mood and growth. Pure: time is passed in, so it can be tested and caught up after a restart.

/** Saves are merged over a new life, so an old one keeps working; this is for the day that is not enough. */
export const LIFE_VERSION = 1;

export interface Life {
  version: number;
  water: number;
  energy: number;
  joy: number;
  growth: number;
  /** 0 to 100. Only a character with a temper ever heats up. */
  heat: number;
  asleep: boolean;
  bornAt: number;
  updatedAt: number;
  lastCare: Record<string, number>;
}

export type CareAction = 'water' | 'sun' | 'pet' | 'play';
export const CARE_ACTIONS: CareAction[] = ['water', 'sun', 'pet', 'play'];
const STAGE_AT = [0, 20, 80, 240];

const HOUR = 3600_000;
const MIN = 60_000;
const FLOOR = 8;
const PER_HOUR = { water: 10, energy: 7, joy: 12 };
const SLEEP_GAIN = 25;
const CONTENTED = 50;
const HEAT_UP = 35;
const COOL_DOWN = 20;
const SOOTHED: Record<CareAction, number> = { water: 18, sun: 18, pet: 6, play: 18 };
export const RAMPAGE = 55;

const clamp = (n: number) => Math.max(FLOOR, Math.min(100, n));

export function newLife(now: number): Life {
  return { version: LIFE_VERSION, water: 80, energy: 80, joy: 80, growth: 0, heat: 0, asleep: false, bornAt: now, updatedAt: now, lastCare: {} };
}

export function advance(l: Life, now: number, o: { away?: boolean; temper?: boolean } = {}): void {
  const hours = Math.max(0, now - l.updatedAt) / HOUR;
  l.updatedAt = now;
  // Time the app was closed counts at a quarter rate: it drooped, it did not suffer.
  const rate = o.away ? 0.25 : 1;
  const thriving = mood(l) !== 'wilting';
  l.water = clamp(l.water - PER_HOUR.water * hours * rate);
  l.joy = clamp(l.joy - PER_HOUR.joy * hours * rate * (l.asleep ? 0.3 : 1));
  l.energy = clamp(l.energy + (l.asleep ? SLEEP_GAIN : -PER_HOUR.energy) * hours * rate);
  if (o.temper && !l.asleep) {
    const low = Math.min(l.water, l.energy, l.joy);
    const heated = l.heat + (low < CONTENTED ? ((CONTENTED - low) / CONTENTED) * HEAT_UP : -COOL_DOWN) * hours * rate;
    // Nobody should open their laptop to a dragon already loose.
    l.heat = Math.max(0, Math.min(o.away ? Math.max(l.heat, RAMPAGE - 10) : 100, heated));
  }
  if (thriving) l.growth += hours * rate;
}

const COOLDOWN: Record<CareAction, number> = { water: 30 * MIN, sun: 30 * MIN, pet: 2 * MIN, play: 15 * MIN };

export function care(l: Life, action: CareAction, now: number): 'done' | 'full' | 'tired' {
  const outcome = tend(l, action, now);
  if (outcome === 'done') l.heat = Math.max(0, l.heat - SOOTHED[action]);
  return outcome;
}

function tend(l: Life, action: CareAction, now: number): 'done' | 'full' | 'tired' {
  const fresh = now - (l.lastCare[action] ?? 0) >= COOLDOWN[action];
  if (fresh) { l.growth += action === 'pet' ? 0.1 : 1; l.lastCare[action] = now; }
  switch (action) {
    case 'water': {
      if (l.water > 92) return 'full';
      l.water = clamp(l.water + 40);
      return 'done';
    }
    case 'sun':
      l.energy = clamp(l.energy + 25);
      return 'done';
    case 'pet':
      l.joy = clamp(l.joy + 8);
      return 'done';
    case 'play':
      if (l.energy < 15) return 'tired';
      l.joy = clamp(l.joy + 25);
      l.energy = clamp(l.energy - 6);
      return 'done';
  }
}

/** How big a hot temper makes the pet: 1 when calm, `max` at full fury. */
export function bulk(l: Life, max: number): number {
  return 1 + Math.max(0, (l.heat - 15) / 85) ** 1.4 * (max - 1);
}

export type Mood = 'happy' | 'content' | 'thirsty' | 'tired' | 'lonely' | 'wilting';

export function mood(l: Life): Mood {
  const low = Math.min(l.water, l.energy, l.joy);
  if (low < 15) return 'wilting';
  if (low < 35) return l.water === low ? 'thirsty' : l.energy === low ? 'tired' : 'lonely';
  return low > 65 ? 'happy' : 'content';
}

export function stage(l: Life): number {
  return STAGE_AT.findLastIndex((at) => l.growth >= at);
}
