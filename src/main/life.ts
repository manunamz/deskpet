// Needs, mood and growth. Pure: time is passed in, so it can be tested and caught up after a restart.

export interface Life {
  name: string;
  water: number;
  energy: number;
  joy: number;
  growth: number;
  asleep: boolean;
  bornAt: number;
  updatedAt: number;
  lastCare: Record<string, number>;
}

export type CareAction = 'water' | 'sun' | 'pet' | 'play';
export const CARE_ACTIONS: CareAction[] = ['water', 'sun', 'pet', 'play'];
export const STAGES = ['sprout', 'sapling', 'young tree', 'bonsai'] as const;
const STAGE_AT = [0, 20, 80, 240];

const HOUR = 3600_000;
const MIN = 60_000;
const FLOOR = 8;
const PER_HOUR = { water: 10, energy: 7, joy: 12 };
const SLEEP_GAIN = 25;

const clamp = (n: number) => Math.max(FLOOR, Math.min(100, n));

export function newLife(now: number): Life {
  return { name: 'Sprig', water: 80, energy: 80, joy: 80, growth: 0, asleep: false, bornAt: now, updatedAt: now, lastCare: {} };
}

export function advance(l: Life, now: number, awayFor = 0): void {
  const hours = Math.max(0, now - l.updatedAt) / HOUR;
  l.updatedAt = now;
  // Time the app was closed counts at a quarter rate: it drooped, it did not suffer.
  const rate = awayFor > 0 ? 0.25 : 1;
  const thriving = mood(l) !== 'wilting';
  l.water = clamp(l.water - PER_HOUR.water * hours * rate);
  l.joy = clamp(l.joy - PER_HOUR.joy * hours * rate * (l.asleep ? 0.3 : 1));
  l.energy = clamp(l.energy + (l.asleep ? SLEEP_GAIN : -PER_HOUR.energy) * hours * rate);
  if (thriving) l.growth += hours * rate;
}

const COOLDOWN: Record<CareAction, number> = { water: 30 * MIN, sun: 30 * MIN, pet: 2 * MIN, play: 15 * MIN };

export function care(l: Life, action: CareAction, now: number): { line: string; animation: string } {
  const fresh = now - (l.lastCare[action] ?? 0) >= COOLDOWN[action];
  if (fresh) { l.growth += action === 'pet' ? 0.1 : 1; l.lastCare[action] = now; }
  switch (action) {
    case 'water': {
      if (l.water > 92) return { line: 'My roots are swimming already!', animation: 'shake' };
      l.water = clamp(l.water + 40);
      return { line: 'Ahh. Straight to the roots.', animation: 'drink' };
    }
    case 'sun':
      l.energy = clamp(l.energy + 25);
      return { line: 'Mmm, photosynthesis.', animation: 'sunbathe' };
    case 'pet':
      l.joy = clamp(l.joy + 8);
      return { line: '', animation: 'nuzzle' };
    case 'play':
      if (l.energy < 15) return { line: 'Too droopy to play. A little sun first?', animation: 'wilt' };
      l.joy = clamp(l.joy + 25);
      l.energy = clamp(l.energy - 6);
      return { line: 'Again! Again!', animation: 'dance' };
  }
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
