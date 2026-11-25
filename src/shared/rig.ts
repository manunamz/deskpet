// The pet's skeleton. Built-in animations and agent-authored ones share this format.

export const JOINTS = {
  x: [-60, 60, 0, 'shift sideways, px'],
  y: [-60, 20, 0, 'shift vertically, px; negative is up'],
  lean: [-40, 40, 0, 'whole-body tilt, degrees'],
  squash: [0.6, 1.4, 1, 'vertical scale; width compensates'],
  spin: [-360, 360, 0, 'spin about the middle, degrees'],
  armL: [-60, 170, 0, 'left arm raise, degrees'],
  armR: [-60, 170, 0, 'right arm raise, degrees'],
  legL: [-45, 45, 0, 'left leg swing, degrees'],
  legR: [-45, 45, 0, 'right leg swing, degrees'],
  canopy: [-30, 30, 0, 'plant sway, degrees'],
  fluff: [0.6, 1.4, 1, 'plant size'],
  eyes: [0, 1.4, 1, 'eye openness; 0 is closed'],
  lookX: [-1, 1, 0, 'gaze, left to right'],
  lookY: [-1, 1, 0, 'gaze, up to down'],
  brow: [-1, 1, 0, 'brows; -1 worried, 1 cross'],
  smile: [-1, 1, 0.5, 'mouth curve; -1 frown'],
  mouth: [0, 1, 0, 'mouth openness'],
  blush: [0, 1, 0, 'cheek colour'],
} as const satisfies Record<string, readonly [number, number, number, string]>;

export type Joint = keyof typeof JOINTS;
export type Pose = Partial<Record<Joint, number>>;
export type Prop = 'none' | 'water' | 'sun' | 'zzz' | 'heart' | 'note' | 'dots' | 'bang' | 'sparkle' | 'spring' | 'melon' | 'coal' | 'gold' | 'fire' | 'bubbles' | 'worm' | 'candle' | 'moon' | 'oil' | 'bolt' | 'fish' | 'bone' | 'seeds' | 'carrot' | 'lettuce' | 'yarn' | 'ball' | 'wheel';
export const PROPS: Prop[] = ['none', 'water', 'sun', 'zzz', 'heart', 'note', 'dots', 'bang', 'sparkle', 'spring', 'melon', 'coal', 'gold', 'fire', 'bubbles', 'worm', 'candle', 'moon', 'oil', 'bolt', 'fish', 'bone', 'seeds', 'carrot', 'lettuce', 'yarn', 'ball', 'wheel'];

export interface Keyframe { t: number; pose: Pose; prop?: Prop }
export interface Animation { keyframes: Keyframe[]; loop?: boolean }

export const JOINT_NAMES = Object.keys(JOINTS) as Joint[];
export const REST = Object.fromEntries(JOINT_NAMES.map((j) => [j, JOINTS[j][2]])) as Record<Joint, number>;

const k = (t: number, pose: Pose, prop?: Prop): Keyframe => (prop ? { t, pose, prop } : { t, pose });

const eat = (prop: Prop): Animation => ({ keyframes: [k(0, {}, prop), k(300, { mouth: 0.7, armL: 60, armR: 60, lookY: 0.7 }), k(550, { mouth: 0.05, armL: 60, armR: 60, squash: 0.96 }), k(800, { mouth: 0.7, armL: 60, armR: 60, lookY: 0.7 }), k(1050, { mouth: 0.05, armL: 60, armR: 60, squash: 0.96 }), k(1500, { smile: 1, blush: 0.6, eyes: 0.1 }, 'none'), k(2100, {})] });
const bask = (prop: Prop): Animation => ({ keyframes: [k(0, {}, prop), k(600, { eyes: 0.05, smile: 0.9, lean: -3, canopy: -5 }), k(2400, { eyes: 0.05, smile: 1, lean: 3, canopy: 5, blush: 0.6 }), k(3300, {})] });
const delight = (prop: Prop): Animation => ({ keyframes: [k(0, {}, prop), k(250, { y: -18, armL: 110, armR: 110, smile: 1, eyes: 1.2 }), k(500, { armL: 80, armR: 80, squash: 0.9 }), k(750, { y: -22, armL: 120, armR: 120, smile: 1, eyes: 1.2 }), k(1000, { armL: 80, armR: 80, squash: 0.9 }), k(1600, { smile: 1 }), k(2400, {})] });

export const ANIMATIONS: Record<string, Animation> = {
  wave: { keyframes: [k(0, {}), k(200, { armR: 150, lean: -5 }), k(400, { armR: 110, lean: -5 }), k(600, { armR: 150, lean: -5 }), k(800, { armR: 110, lean: -5 }), k(1000, { armR: 150, lean: -5 }), k(1300, {})] },
  nod: { keyframes: [k(0, {}), k(150, { squash: 0.93, canopy: 8, lookY: 0.6 }), k(300, {}), k(450, { squash: 0.93, canopy: 8, lookY: 0.6 }), k(650, {})] },
  shake: { keyframes: [k(0, {}), k(120, { lean: -7, lookX: -0.7 }), k(300, { lean: 7, lookX: 0.7 }), k(480, { lean: -7, lookX: -0.7 }), k(660, { lean: 7, lookX: 0.7 }), k(820, {})] },
  jump: { keyframes: [k(0, {}), k(140, { squash: 0.75 }), k(360, { y: -50, squash: 1.15, armL: 120, armR: 120, fluff: 1.1 }), k(560, { squash: 0.78 }), k(740, {})] },
  hop: { keyframes: [k(0, {}), k(90, { squash: 0.85 }), k(220, { y: -18, squash: 1.08 }), k(340, { squash: 0.9 }), k(450, {})] },
  spin: { keyframes: [k(0, {}), k(140, { squash: 0.8 }), k(700, { spin: 360, y: -26, armL: 90, armR: 90 }), k(701, { spin: 0, y: -26 }), k(840, { squash: 0.85 }), k(960, {})] },
  dance: { loop: true, keyframes: [k(0, { lean: -12, armL: 130, armR: 10, legR: 18 }, 'note'), k(260, { y: -8, armL: 70, armR: 70 }), k(520, { lean: 12, armL: 10, armR: 130, legL: -18 }), k(780, { y: -8, armL: 70, armR: 70 }), k(1040, { lean: -12, armL: 130, armR: 10, legR: 18 })] },
  cheer: { keyframes: [k(0, {}), k(180, { y: -20, armL: 155, armR: 155, smile: 1, mouth: 0.6 }, 'sparkle'), k(360, { armL: 130, armR: 130, smile: 1 }), k(540, { y: -20, armL: 155, armR: 155, smile: 1, mouth: 0.6 }), k(800, { armL: 130, armR: 130, smile: 1 }), k(1100, {})] },
  think: { loop: true, keyframes: [k(0, { armR: 95, lean: 4, lookX: -0.6, lookY: -0.8, brow: -0.2, smile: 0 }, 'dots'), k(900, { armR: 88, lean: 6, lookX: 0.6, lookY: -0.8, brow: -0.2, smile: 0, canopy: 5 }), k(1800, { armR: 95, lean: 4, lookX: -0.6, lookY: -0.8, brow: -0.2, smile: 0 })] },
  listen: { loop: true, keyframes: [k(0, { lookY: -0.7, armL: 20, eyes: 1.15, canopy: -3 }), k(1200, { lookY: -0.7, armL: 24, eyes: 1.15, canopy: 3 }), k(2400, { lookY: -0.7, armL: 20, eyes: 1.15, canopy: -3 })] },
  work: { loop: true, keyframes: [k(0, { armL: 50, armR: 20, lookY: 0.7, brow: 0.3, smile: 0.1 }), k(140, { armL: 20, armR: 50, lookY: 0.7, brow: 0.3, smile: 0.1, squash: 0.98 }), k(280, { armL: 50, armR: 20, lookY: 0.7, brow: 0.3, smile: 0.1 })] },
  drink: { keyframes: [k(0, {}, 'water'), k(500, { lean: -6, mouth: 0.8, eyes: 0.3, fluff: 0.95 }), k(1600, { lean: -6, mouth: 0.5, eyes: 0.1, fluff: 1.08 }), k(2200, { fluff: 1.15, smile: 1, blush: 0.7 }, 'sparkle'), k(2900, {})] },
  sunbathe: { keyframes: [k(0, {}, 'sun'), k(700, { armL: 100, armR: 100, eyes: 0.05, smile: 0.9, canopy: -6 }), k(2600, { armL: 112, armR: 112, eyes: 0.05, smile: 1, canopy: 6, fluff: 1.08, blush: 0.5 }), k(3400, {})] },
  soak: { keyframes: [k(0, {}, 'spring'), k(350, { y: -14, squash: 1.08 }), k(650, { y: 6, squash: 0.86 }), k(1200, { y: 2, squash: 0.94, eyes: 0, smile: 0.9, blush: 0.7, canopy: -3 }), k(3200, { y: 2, squash: 0.97, eyes: 0, smile: 1, blush: 0.9, canopy: 3 }), k(4600, { y: 2, squash: 0.94, eyes: 0, smile: 0.9, blush: 0.9, canopy: -3 }), k(5200, {})] },
  munch: { keyframes: [k(0, {}, 'melon'), k(300, { mouth: 0.6, armL: 60, armR: 60, lookY: 0.7 }), k(550, { mouth: 0.05, armL: 60, armR: 60, squash: 0.97 }), k(800, { mouth: 0.6, armL: 60, armR: 60, lookY: 0.7 }), k(1050, { mouth: 0.05, armL: 60, armR: 60, squash: 0.97 }), k(1300, { mouth: 0.6, armL: 60, armR: 60 }), k(1550, { mouth: 0.05, armL: 60, armR: 60, squash: 0.97 }), k(2100, { smile: 1, blush: 0.6, eyes: 0.1 }, 'none'), k(2700, {})] },
  balance: { keyframes: [k(0, { lookY: -0.9 }), k(400, { lean: -8, canopy: 18, armL: 90, armR: 40, lookY: -0.9, eyes: 1.2 }), k(900, { lean: 8, canopy: -20, armL: 40, armR: 90, lookY: -0.9, eyes: 1.2 }), k(1400, { lean: -5, canopy: 12, armL: 80, armR: 60, lookY: -0.9 }), k(1800, { lean: 3, canopy: -6, armL: 70, armR: 70, lookY: -0.9 }), k(2200, { armL: 120, armR: 120, smile: 1 }, 'sparkle'), k(3000, {})] },
  coals: eat('coal'),
  slurp: eat('worm'),
  fish: eat('fish'),
  bone: eat('bone'),
  seeds: eat('seeds'),
  carrot: eat('carrot'),
  lettuce: eat('lettuce'),
  snooze: bask('zzz'),
  fetched: delight('ball'),
  sing: { keyframes: [k(0, {}, 'note'), k(250, { lean: -8, mouth: 0.8, fluff: 1.15, eyes: 0.1 }), k(500, { lean: 8, mouth: 0.2 }), k(750, { lean: -8, mouth: 0.9, fluff: 1.15, eyes: 0.1 }), k(1000, { lean: 8, mouth: 0.2 }), k(1400, { mouth: 1, y: -8, armL: 70, armR: 70, eyes: 0.1 }), k(2000, { smile: 1 }), k(2600, {})] },
  pounce: { keyframes: [k(0, {}, 'yarn'), k(350, { squash: 0.75, eyes: 1.3, lookX: 0.6, lookY: 0.6, lean: -4 }), k(550, { squash: 0.77, lean: 4, eyes: 1.3, lookX: 0.6, lookY: 0.6 }), k(800, { x: 26, y: -30, squash: 1.15, armL: 70, armR: 110 }), k(1000, { x: 34, squash: 0.85, armR: 60, smile: 1 }), k(1700, { x: 34, smile: 1, blush: 0.5 }), k(2300, {})] },
  bellyrub: { keyframes: [k(0, {}, 'heart'), k(300, { lean: -35, y: -24, legL: 30, legR: -20, armL: 80, armR: 80, eyes: 0.1, mouth: 0.6, smile: 1 }), k(500, { lean: -38, y: -24, legL: -10, legR: 30, armL: 60, armR: 100, eyes: 0.1, mouth: 0.6, smile: 1 }), k(700, { lean: -35, y: -24, legL: 30, legR: -20, armL: 100, armR: 60, eyes: 0.1, mouth: 0.6, smile: 1 }), k(900, { lean: -38, y: -24, legL: -10, legR: 30, eyes: 0.1, mouth: 0.6, smile: 1, blush: 0.8 }), k(1600, {})] },
  wheel: { keyframes: [k(0, {}, 'wheel'), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => k(i * 220, { legL: i % 2 ? 35 : -35, legR: i % 2 ? -35 : 35, lean: i % 2 ? 4 : -2, y: i % 2 ? -5 : 0, armL: 20, armR: 20, smile: 1, lookX: 0.7 })), k(2700, {})] },
  binky: { keyframes: [k(0, {}), k(160, { squash: 0.75 }), k(420, { y: -52, squash: 1.15, spin: -35, legL: -30, legR: 35, canopy: -18 }), k(620, { squash: 0.8 }), k(780, { squash: 0.76 }), k(1040, { y: -56, squash: 1.15, spin: 35, legL: -35, legR: 30, canopy: 18, smile: 1 }, 'sparkle'), k(1240, { squash: 0.8 }), k(1700, {})] },
  hoard: delight('gold'),
  bubbles: delight('bubbles'),
  refresh: bask('bubbles'),
  candle: bask('candle'),
  gloom: bask('moon'),
  oilup: bask('oil'),
  charge: bask('bolt'),
  polish: bask('sparkle'),
  boo: { keyframes: [k(0, {}), k(500, { squash: 0.75, eyes: 0.4, lookX: -0.6 }), k(700, { y: -34, squash: 1.25, armL: 150, armR: 150, eyes: 1.4, mouth: 1, fluff: 1.2 }, 'bang'), k(1300, { y: -28, squash: 1.2, armL: 140, armR: 140, eyes: 1.4, mouth: 0.9 }), k(1900, { eyes: 0.1, smile: 1, blush: 0.8 }, 'none'), k(2500, {})] },
  roar: { keyframes: [k(0, {}), k(300, { squash: 0.85, eyes: 0.5, brow: 1 }), k(600, { squash: 1.12, mouth: 1, brow: 1, armL: 100, armR: 100, smile: -0.4 }, 'fire'), k(1000, { squash: 1.08, mouth: 0.9, brow: 1, lean: -6, armL: 100, armR: 100 }), k(1400, { squash: 1.12, mouth: 1, brow: 1, lean: 6, armL: 100, armR: 100 }), k(1800, {}, 'none')] },
  stomp: { keyframes: [k(0, { brow: 1 }), k(180, { y: -24, legL: 25, brow: 1 }), k(300, { squash: 0.82, brow: 1 }), k(520, { y: -24, legR: -25, brow: 1 }), k(640, { squash: 0.82, brow: 1 }), k(860, { y: -30, brow: 1 }), k(980, { squash: 0.78, brow: 1 }), k(1300, {})] },
  nuzzle: { keyframes: [k(0, {}, 'heart'), k(250, { lean: 9, eyes: 0.1, smile: 1, blush: 1, canopy: 6 }), k(550, { lean: -9, eyes: 0.1, smile: 1, blush: 1, canopy: -6 }), k(850, { lean: 6, eyes: 0.1, smile: 1, blush: 1 }), k(1300, {})] },
  sleep: { loop: true, keyframes: [k(0, { squash: 0.9, eyes: 0, lean: 5, smile: 0.2, armL: -20, armR: -20, canopy: 6 }, 'zzz'), k(1800, { squash: 0.95, eyes: 0, lean: 5, smile: 0.2, armL: -20, armR: -20, canopy: 9 }), k(3600, { squash: 0.9, eyes: 0, lean: 5, smile: 0.2, armL: -20, armR: -20, canopy: 6 })] },
  yawn: { keyframes: [k(0, {}), k(350, { eyes: 0.5, lean: -3, armL: 40 }), k(800, { eyes: 0, mouth: 1, squash: 1.1, armL: 130, armR: 130, lean: -4, smile: 0 }), k(1400, { eyes: 0, mouth: 0.9, squash: 1.08, armL: 120, armR: 120, lean: 2, smile: 0 }), k(1750, { eyes: 0.3, squash: 0.94, smile: 0.3 }), k(2000, { eyes: 0.4, squash: 0.97 })] },
  wake: { keyframes: [k(0, { eyes: 0, squash: 0.9 }), k(400, { eyes: 0.2, squash: 1.15, armL: 140, armR: 140, mouth: 0.9 }), k(1200, { eyes: 0.2, squash: 1.12, armL: 150, armR: 150, mouth: 0.9 }), k(1600, {})] },
  startle: { keyframes: [k(0, {}, 'bang'), k(80, { y: -14, squash: 1.2, eyes: 1.4, mouth: 0.6, fluff: 1.2, armL: 70, armR: 70 }), k(500, { eyes: 1.4, mouth: 0.4, fluff: 1.1 }), k(900, {})] },
  wilt: { keyframes: [k(0, {}), k(700, { canopy: 24, fluff: 0.85, smile: -0.7, brow: -0.8, armL: -30, armR: -30, lookY: 0.7 }), k(2600, { canopy: 26, fluff: 0.82, smile: -0.8, brow: -0.8, armL: -35, armR: -35, lookY: 0.8 }), k(3300, {})] },
  dangle: { loop: true, keyframes: [k(0, { armL: 120, armR: 120, legL: 20, legR: -10, eyes: 1.3, mouth: 0.4, squash: 1.1 }), k(220, { armL: 100, armR: 130, legL: -15, legR: 20, eyes: 1.3, mouth: 0.4, squash: 1.1 }), k(440, { armL: 120, armR: 120, legL: 20, legR: -10, eyes: 1.3, mouth: 0.4, squash: 1.1 })] },
  walk: { loop: true, keyframes: [k(0, { legL: 28, legR: -28, lean: 3, armL: 10, armR: -15, canopy: -4 }), k(150, { y: -4 }), k(300, { legL: -28, legR: 28, lean: -3, armL: -15, armR: 10, canopy: 4 }), k(450, { y: -4 }), k(600, { legL: 28, legR: -28, lean: 3, armL: 10, armR: -15, canopy: -4 })] },
};

export const EMOTIONS: Record<string, Pose> = {
  neutral: {},
  happy: { smile: 1, blush: 0.4 },
  excited: { smile: 1, eyes: 1.25, blush: 0.6, fluff: 1.08 },
  sad: { smile: -0.8, brow: -0.8, canopy: 12, eyes: 0.8 },
  cross: { smile: -0.5, brow: 0.9 },
  worried: { smile: -0.3, brow: -0.9, eyes: 1.1 },
  surprised: { eyes: 1.35, mouth: 0.5, smile: 0 },
  sleepy: { eyes: 0.35, smile: 0.1, lean: 3 },
  smug: { eyes: 0.55, smile: 0.9, lookX: 0.6, brow: 0.2 },
};

export function samplePose(a: Animation, ms: number): { pose: Pose; prop: Prop; done: boolean } {
  const ks = a.keyframes;
  const end = ks[ks.length - 1].t;
  const done = !a.loop && ms >= end;
  const t = a.loop && end > 0 ? ms % end : Math.min(ms, end);
  let i = 0;
  while (i < ks.length - 2 && ks[i + 1].t <= t) i++;
  const from = ks[i], to = ks[Math.min(i + 1, ks.length - 1)];
  const u = to.t > from.t ? Math.max(0, Math.min(1, (t - from.t) / (to.t - from.t))) : 1;
  const e = u * u * (3 - 2 * u);
  const pose: Pose = {};
  for (const j of JOINT_NAMES) {
    const p = from.pose[j], q = to.pose[j];
    if (p === undefined && q === undefined) continue;
    const p0 = p ?? REST[j];
    pose[j] = p0 + ((q ?? REST[j]) - p0) * e;
  }
  let prop: Prop = 'none';
  for (const f of ks) if (f.t <= t && f.prop) prop = f.prop;
  return { pose, prop: done ? 'none' : prop, done };
}

/** Validates agent input: clamps joints, rejects unknown ones with a message an agent can act on. */
export function parseAnimation(input: unknown): Animation {
  const raw = input as { keyframes?: unknown; loop?: unknown };
  if (!Array.isArray(raw?.keyframes) || raw.keyframes.length < 1) throw new Error('keyframes must be a non-empty array');
  if (raw.keyframes.length > 200) throw new Error('at most 200 keyframes');
  let last = -1;
  const keyframes = raw.keyframes.map((f: any, i: number): Keyframe => {
    if (typeof f?.t !== 'number' || !(f.t >= 0 && f.t <= 60000)) throw new Error(`keyframes[${i}].t must be milliseconds between 0 and 60000`);
    if (f.t <= last) throw new Error(`keyframes[${i}].t must be greater than the previous one`);
    last = f.t;
    if (f.prop !== undefined && !PROPS.includes(f.prop)) throw new Error(`keyframes[${i}].prop must be one of ${PROPS.join(', ')}`);
    return { t: f.t, pose: parsePose(f.pose ?? {}), ...(f.prop ? { prop: f.prop } : {}) };
  });
  if (keyframes[0].t > 0) keyframes.unshift({ t: 0, pose: {} });
  return { keyframes, loop: raw.loop === true };
}

export function parsePose(input: unknown): Pose {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('pose must be an object');
  const out: Pose = {};
  for (const [name, v] of Object.entries(input)) {
    if (!Object.hasOwn(JOINTS, name)) throw new Error(`unknown joint "${name}"; joints are ${JOINT_NAMES.join(', ')}`);
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`joint "${name}" must be a number`);
    const [min, max] = JOINTS[name as Joint];
    out[name as Joint] = Math.max(min, Math.min(max, v));
  }
  return out;
}

/** Pulls [wave]-style stage directions out of a reply, so a text-only brain can still act. */
export function parseDirections(text: string): { text: string; animation?: string; emotion?: string } {
  let animation: string | undefined, emotion: string | undefined;
  const clean = text.replace(/\[([a-z]+)\]/gi, (whole, word: string) => {
    const w = word.toLowerCase();
    if (Object.hasOwn(ANIMATIONS, w)) { animation ??= w; return ''; }
    if (Object.hasOwn(EMOTIONS, w)) { emotion ??= w; return ''; }
    return whole;
  });
  // A made-up direction at either end is still a direction, just not one the pet can act on.
  const spoken = clean.trim().replace(/^\[[a-z]+\]\s*|\s*\[[a-z]+\]$/gi, '');
  return { text: spoken.replace(/[ \t]{2,}/g, ' ').trim(), animation, emotion };
}
