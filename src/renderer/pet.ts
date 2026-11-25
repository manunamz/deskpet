import { ANIMATIONS, EMOTIONS, JOINT_NAMES, REST, samplePose, type Animation, type Joint, type Pose, type Prop } from '../shared/rig.ts';
import type { CharacterId } from '../shared/characters.ts';
import { ART } from './art.ts';
import { icon } from './icon.ts';
import { Mic } from './mic.ts';
import type { Bubble } from '../main/speech.ts';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const svg = $<SVGSVGElement>('#pet');

const drop = '<path class="line" fill="#69b9e8" d="M0-8C6 0 7 3 7 6a7 7 0 0 1-14 0C-7 3-6 0 0-8Z"/>';
const PROP_ART: Record<Prop, string> = {
  none: '',
  water: `<g class="float" transform="translate(52 22)">${drop}</g><g class="float" transform="translate(98 34)">${drop}</g><g class="float" transform="translate(76 8)">${drop}</g>`,
  sun: `<g transform="translate(22 24)"><g class="turn">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path class="line" d="M0-17v-7" transform="rotate(${a})"/>`).join('')}</g><circle class="line" r="12" fill="#ffd45e"/></g>`,
  zzz: ['112 92', '123 76', '135 58'].map((p, i) => `<text class="float" transform="translate(${p})" font-size="${13 + i * 4}" font-weight="800" fill="#fff" stroke="#22333b" stroke-width="3" paint-order="stroke">z</text>`).join(''),
  heart: ['18 88', '128 80'].map((p) => `<path class="line float" fill="#ef6f7c" transform="translate(${p})" d="M0 9C-14-2-8-11 0-5 8-11 14-2 0 9Z"/>`).join(''),
  note: ['16 80', '130 70'].map((p) => `<text class="float" transform="translate(${p})" font-size="24" fill="#fff" stroke="#22333b" stroke-width="3" paint-order="stroke">♪</text>`).join(''),
  dots: [0, 1, 2].map((i) => `<circle class="line float" cx="${116 + i * 12}" cy="${92 - i * 5}" r="${3.5 + i}" fill="#fffaf0"/>`).join(''),
  spring: `<path class="line" fill="#79cfd2" d="M-4 152q4-13 79-13t79 13l-5 34H1z"/><ellipse cx="75" cy="151" rx="74" ry="9" fill="#b4ecea"/><path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".9" d="M22 152q9-4 18 0M104 150q9-4 18 0M66 157q9-4 18 0"/>${[[-2, 168, 17, '#7f8a90'], [152, 168, 17, '#8d989e'], [20, 176, 16, '#98a3a8'], [131, 176, 15, '#7f8a90'], [49, 180, 16, '#858f95'], [103, 180, 16, '#98a3a8'], [76, 182, 15, '#8d989e']].map(([x, y, r, c]) => `<path class="line" fill="${c}" d="M${+x - +r} ${+y + 8}q-1-${+r} ${+r * 0.6}-${+r * 1.1}t${+r} 2q${+r * 0.5} 5 ${+r * 0.4} ${+r}z"/>`).join('')}${[6, 30, 118, 142].map((x, i) => `<path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75" d="M${x} ${136 - (i % 2) * 10}q-8-9 0-18t0-18"/>`).join('')}`,
  fish: '<g transform="translate(75 150)"><path class="line" fill="#7fb6cf" d="M-22 0q16-16 32 0l12-9v18L10 0q-16 16-32 0z"/><circle cx="-12" cy="-2" r="2" fill="#22333b"/></g>',
  bone: '<path class="line" fill="#fffaf0" transform="translate(75 150)" d="M-14-4H14q0-8 7-7 6 1 4 7 5 1 4 6-2 6-8 4 0 7-6 5-3-1-3-5h-24q0 5-4 6-6 1-5-6-7 1-8-4-1-5 4-6-2-6 4-7 7-1 9 7z"/>',
  seeds: ['60 152 -20', '75 148 8', '89 153 30'].map((p) => { const [x, y, r] = p.split(' '); return `<g transform="translate(${x} ${y}) rotate(${r})"><path class="line" fill="#4a4550" d="M0-11Q9 0 0 11-9 0 0-11Z"/><path stroke="#e9e2d2" stroke-width="1.8" d="M0-6V6"/></g>`; }).join(''),
  carrot: '<g transform="translate(75 148) rotate(35)"><path class="line" fill="#5fae55" d="M-3-14q-10-10-4-16 4 4 5 8 1-8 6-10 4 6-1 18z"/><path class="line" fill="#f28c38" d="M-9-14H9Q8 8 0 24-8 8-9-14Z"/><path stroke="#c96a20" stroke-width="2" d="M-8-5h6M2 3h5"/></g>',
  lettuce: '<g transform="translate(75 150)"><path class="line" fill="#8fd16a" d="M-24 6q-4-12 8-14 4-12 16-8 12-4 16 8 12 2 8 14-10 10-24 8-14 2-24-8z"/><path fill="none" stroke="#e6f7cf" stroke-width="3" stroke-linecap="round" d="M0 12V-8M0 4l-12-5M0 4l12-5"/></g>',
  yarn: '<g transform="translate(132 170)"><circle class="line" r="14" fill="#b678d1"/><path fill="none" stroke="#7d4a96" stroke-width="2" d="M-11-6q12-4 20 8M-12 3q10-2 15 8M-4-13q12 4 14 14"/><path fill="none" stroke="#7d4a96" stroke-width="2.4" stroke-linecap="round" d="M-12 8q-10 8-18 4"/></g>',
  ball: '<g transform="translate(75 150)"><circle class="line" r="12" fill="#d5e84f"/><path fill="none" stroke="#fff" stroke-width="2.5" d="M-9-7q8 7 0 14M9-7q-8 7 0 14"/></g>',
  wheel: `<g transform="translate(75 114)"><circle r="68" fill="none" stroke="#22333b" stroke-width="9"/><circle r="68" fill="none" stroke="#f0a04b" stroke-width="5"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => `<path stroke="#22333b" stroke-width="4" stroke-linecap="round" d="M0-68v9" transform="rotate(${d})"/>`).join('')}</g>`,
  coal: '<g transform="translate(75 150)"><path class="line" fill="#3b3a40" d="M-16 6l-2-9 8-9h14l11 7 1 9-8 6h-16z"/><path fill="none" stroke="#ff8a3c" stroke-width="3" stroke-linecap="round" d="M-9-2l6 4 4-7 7 5"/></g>',
  gold: [['20 168', 9], ['33 172', 11], ['125 170', 11], ['112 173', 9], ['128 62', 8], ['18 70', 8]].map(([p, r]) => `<g transform="translate(${p})"><circle class="line" r="${r}" fill="#ffd45e"/><circle r="${+r - 4}" fill="none" stroke="#d69b2d" stroke-width="2"/></g>`).join(''),
  fire: '<g transform="translate(75 136) scale(.62)"><path class="line" fill="#ff7a2f" d="M0-2c30 4 44 22 34 48-5-5-8-6-12-5 1 8-5 13-12 16 0-7-3-11-9-13-4 4-6 8-5 15-9-4-15-10-14-18-6 1-9 3-12 8C-38 24-28 4 0-2Z"/><path fill="#ffd45e" d="M0 6c15 5 21 14 17 27-8 0-12 3-16 9-4-7-9-10-17-10C-20 20-13 10 0 6Z"/></g>',
  bubbles: [['16 96', 8], ['30 62', 5], ['128 100', 9], ['136 70', 6], ['112 46', 7], ['58 40', 5]].map(([p, r]) => `<g transform="translate(${p})"><circle r="${r}" fill="#d7f3fb" fill-opacity=".8" stroke="#22333b" stroke-width="2"/><circle cx="-2" cy="-2" r="1.8" fill="#fff"/></g>`).join(''),
  worm: '<path d="M64 136q8 8 4 14t6 10" fill="none" stroke="#22333b" stroke-width="10" stroke-linecap="round"/><path d="M64 136q8 8 4 14t6 10" fill="none" stroke="#c97c68" stroke-width="5.5" stroke-linecap="round"/>',
  candle: '<g transform="translate(126 150)"><circle cy="-28" r="22" fill="#ffd45e" opacity=".3"/><path class="line" fill="#ffc04a" d="M0-38C7-30 6-22 0-20-6-22-7-30 0-38Z"/><rect class="line" x="-8" y="-18" width="16" height="36" rx="3" fill="#fffaf0"/><path class="line" fill="#d6a24b" d="M-15 18h30l-4 8h-22z"/></g>',
  moon: '<path class="line" fill="#ffe9a3" d="M30 12a22 22 0 1 0 18 34A18 18 0 0 1 30 12Z"/><circle cx="118" cy="26" r="2.5" fill="#ffe9a3"/><circle cx="130" cy="48" r="2" fill="#ffe9a3"/>',
  oil: '<g transform="translate(126 108) rotate(-14)"><path class="line" fill="none" d="M-12-2l-26-12" style="stroke-width:4"/><path class="line" fill="#d9a441" d="M-14-6h26v26h-26z"/><path class="line" fill="none" d="M12-2q12 8 0 18" style="stroke-width:4"/></g><path fill="#22333b" d="M88 96q5 7 0 10-5-3 0-10z"/>',
  bolt: ['22 88', '128 84'].map((p) => `<path class="line" fill="#ffd45e" transform="translate(${p})" d="M4-18-10 3h8l-4 16L10-5H2z"/>`).join(''),
  melon: '<g transform="translate(75 152)"><path class="line" fill="#4f9a4d" d="M-27-12H27A27 27 0 0 1-27-12Z"/><path fill="#f0f3cf" d="M-23-11H23A23 23 0 0 1-23-11Z"/><path fill="#ec5f63" d="M-20-11H20A20 20 0 0 1-20-11Z"/><path stroke="#22333b" stroke-width="2.5" stroke-linecap="round" d="M-9-5v2M0-3v3M9-5v2"/></g>',
  bang: '<text x="122" y="90" font-size="36" font-weight="900" fill="#ffd45e" stroke="#22333b" stroke-width="4" paint-order="stroke">!</text>',
  sparkle: ['18 70', '132 62', '122 22'].map((p) => `<path class="line float" fill="#ffe08a" transform="translate(${p})" d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3Z"/>`).join(''),
};

svg.innerHTML = '<g id="root"></g><g id="prop"></g>';

let art = ART.sprig;
let part: Record<string, SVGElement> = {};
const set = (id: string, attr: string, v: string) => part[id].setAttribute(attr, v);

function dress(id: CharacterId): void {
  art = ART[id];
  document.body.dataset.character = id;
  $('#root').innerHTML = art.svg + art.eyes.map(([x, y], i) => {
    const side = 'LR'[i];
    return `<g id="eye${side}">${art.eye}</g><path id="lid${side}" class="lid" d="M${x - 7} ${y + 1}q7 5 14 0"/><path id="brow${side}" class="brow" d="M-6 0H6"/>`;
  }).join('') + '<path id="mouth" class="brow"/>';
  part = Object.fromEntries(['root', 'legL', 'legR', 'plant', 'armL', 'armR', 'eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR', 'mouth', 'blushL', 'blushR', 'prop'].map((n) => [n, $<SVGElement>('#' + n)]));
  grow();
}

function grow(): void {
  const at = Math.max(0, stage);
  part.plant.innerHTML = art.stages[at];
  if (art.bodies) $('#body').innerHTML = art.bodies[at];
}

// --- State ---

let stage = -1, asleep = false, walking = 0, dragging = false, status = 'idle';
let active: { a: Animation; times: number; start: number } | null = null;
let held: { pose: Pose; until: number } | null = null;
let emotion: { pose: Pose; until: number } | null = null;
let mood: Pose = {};
let blinkAt = performance.now() + 2000;
let talkingUntil = 0, aloud = false;
let shownProp: Prop = 'none';
const pose = { ...REST };

const MOODS: Record<string, Pose> = {
  happy: { smile: 0.8 }, content: {}, thirsty: { smile: -0.1, canopy: 8 }, tired: { eyes: 0.6, smile: 0.1 },
  raging: { smile: -0.7, brow: 1, eyes: 1.1 },
  lonely: { smile: -0.3, brow: -0.4 }, wilting: { smile: -0.7, brow: -0.7, canopy: 18, fluff: 0.9 },
};

/** The looping pose the pet falls back to when nothing else is playing. */
function background(): Animation | null {
  if (dragging) return ANIMATIONS.dangle;
  if (walking) return ANIMATIONS.walk;
  if (active) return null;
  if (status === 'thinking') return ANIMATIONS.think;
  if (status === 'working') return ANIMATIONS.work;
  if (status === 'listening') return ANIMATIONS.listen;
  if (asleep) return ANIMATIONS.sleep;
  return null;
}

function frame(now: number): boolean {
  const target: Pose = { ...mood };
  const breath = Math.sin(now / 900);
  target.squash = 1 + breath * 0.012;
  target.canopy = (target.canopy ?? 0) + Math.sin(now / 1300) * 2;
  if (emotion && now < emotion.until) Object.assign(target, emotion.pose); else emotion = null;

  let prop: Prop = 'none', busy = false;
  const bg = background();
  if (bg) {
    const s = samplePose(bg, now);
    Object.assign(target, s.pose);
    prop = s.prop;
    busy = !asleep;
    if (walking && !dragging) target.lookX = walking;
  }
  if (held && now < held.until) Object.assign(target, held.pose); else held = null;
  if (active && !dragging && !walking) {
    const end = active.a.keyframes.at(-1)!.t, t = now - active.start;
    if (active.times > 0 && t >= end * active.times) active = null;
    else {
      const s = samplePose(active.a, end > 0 ? t % end : 0);
      Object.assign(target, s.pose);
      prop = s.prop;
      busy = true;
    }
  }
  if (aloud || now < talkingUntil) {
    target.mouth = 0.25 + 0.4 * Math.abs(Math.sin(now / 75));
    busy = true;
  }
  if (now > blinkAt && !asleep) {
    target.eyes = 0;
    if (now > blinkAt + 130) blinkAt = now + 2200 + Math.random() * 3500;
  }

  let moving = busy;
  for (const j of JOINT_NAMES) {
    const to = target[j] ?? REST[j];
    const snap = j === 'spin' || (j === 'eyes' && now > blinkAt);
    pose[j] += (to - pose[j]) * (snap ? 1 : 0.45);
    if (Math.abs(to - pose[j]) > 0.02) moving = true;
  }
  draw(pose);
  if (prop !== shownProp) { shownProp = prop; part.prop.innerHTML = PROP_ART[prop]; }
  return moving;
}

function draw(p: Record<Joint, number>): void {
  const size = art.sizes[Math.max(0, stage)], wide = (2 - p.squash) * size;
  set('root', 'transform', `translate(${p.x} ${p.y}) rotate(${p.lean} 75 184) rotate(${p.spin} 75 130) translate(75 184) scale(${wide} ${p.squash * size}) translate(-75 -184)`);
  set('legL', 'transform', `rotate(${p.legL} ${art.legs[0]})`);
  set('legR', 'transform', `rotate(${p.legR} ${art.legs[1]})`);
  set('plant', 'transform', `translate(75 ${art.crown}) rotate(${p.canopy}) scale(${p.fluff}) translate(-75 ${-art.crown})`);
  set('armL', 'transform', `translate(${art.arms[0]}) rotate(${p.armL + 18})`);
  set('armR', 'transform', `translate(${art.arms[1]}) rotate(${-p.armR - 18})`);
  const open = Math.max(0.08, p.eyes);
  for (const [i, id] of ['eyeL', 'eyeR'].entries()) {
    const [x, y] = art.eyes[i];
    set(id, 'transform', `translate(${x} ${y}) scale(1 ${open})`);
    for (const c of part[id].querySelectorAll('.pupil')) c.setAttribute('transform', `translate(${p.lookX * 2.6} ${p.lookY * 3.2})`);
  }
  const shut = p.eyes < 0.32;
  for (const id of ['eyeL', 'eyeR']) set(id, 'visibility', shut ? 'hidden' : 'visible');
  for (const id of ['lidL', 'lidR']) set(id, 'visibility', shut ? 'visible' : 'hidden');
  const browShown = String(Math.min(1, Math.abs(p.brow) * 3));
  const browY = art.eyes[0][1] - 12 - Math.max(0, open - 1) * 8;
  set('browL', 'transform', `translate(${art.eyes[0][0]} ${browY}) rotate(${p.brow * 20})`);
  set('browR', 'transform', `translate(${art.eyes[1][0]} ${browY}) rotate(${-p.brow * 20})`);
  set('browL', 'opacity', browShown);
  set('browR', 'opacity', browShown);
  const m = art.mouth, bend = p.smile * 10, gap = p.mouth * 10;
  if (art.beak) {
    // The lower half drops, and the corners of the beak do the smiling.
    $('#beak').setAttribute('transform', `translate(0 ${gap * 1.1})`);
    $('#gape').setAttribute('d', gap > 0.6 ? `M67 109H83L82 ${112 + gap}H68Z` : '');
    set('mouth', 'd', `M64 ${m}q-1.5 0 -2.6 ${-p.smile * 3}M86 ${m}q1.5 0 2.6 ${-p.smile * 3}`);
    set('mouth', 'style', 'stroke-width:2.4');
  } else set('mouth', 'd', gap > 0.6 ? `M68 ${m}Q75 ${m + bend * 0.3} 82 ${m}Q75 ${m + bend + gap * 1.4} 68 ${m}Z` : `M68 ${m}Q75 ${m + bend} 82 ${m}`);
  set('mouth', 'fill', gap > 0.6 && !art.beak ? '#7b2d35' : 'none');
  const blush = String(0.4 + p.blush * 0.5);
  set('blushL', 'opacity', blush);
  set('blushR', 'opacity', blush);
}

// An always-on pet has to be cheap: smooth while it moves, slow while it only breathes.
let timer: ReturnType<typeof setTimeout> | undefined;
function loop(): void {
  clearTimeout(timer);
  const moving = frame(performance.now());
  timer = setTimeout(loop, moving ? 33 : 90);
}

// --- Bubble ---

const bubbleEl = $<HTMLElement>('#bubble'), textEl = $<HTMLElement>('#text'), fromEl = $<HTMLElement>('#from'), buttonsEl = $<HTMLElement>('#buttons');
let bubble: Bubble | null = null, typed = 0, typing: ReturnType<typeof setInterval> | undefined;

function reportRect(): void {
  const r = bubbleEl.getBoundingClientRect();
  window.deskpet.send('bubble-rect', bubble ? { x: Math.floor(r.x), y: Math.floor(r.y) - 10, width: Math.ceil(r.width), height: Math.ceil(r.height) + 20 } : null);
}

function showBubble(b: Bubble | null): void {
  const same = b && bubble?.id === b.id;
  bubble = b;
  clearInterval(typing);
  bubbleEl.hidden = !b;
  if (!b) { talkingUntil = 0; reportRect(); return; }
  if (!same) {
    typed = 0;
    textEl.textContent = '';
    fromEl.textContent = b.kind === 'ask' && b.from ? `${b.from} asks` : '';
    const button = (label: string, fn: () => void) => {
      const el = document.createElement('button');
      el.textContent = label;
      el.onclick = (e) => { e.stopPropagation(); fn(); };
      return el;
    };
    const buttons = b.choices.map((c) => button(c, () => window.deskpet.send('answer', b.id, c)));
    if (b.input) buttons.push(button('Reply…', () => window.deskpet.send('reply')));
    buttonsEl.replaceChildren(...buttons);
  }
  const step = () => {
    const chars = b.text;
    if (typed >= chars.length) { clearInterval(typing); return; }
    typed = Math.min(chars.length, typed + 2);
    textEl.textContent = chars.slice(0, typed);
    textEl.scrollTop = textEl.scrollHeight;
    talkingUntil = performance.now() + 160;
    reportRect();
  };
  typing = setInterval(step, 40);
  step();
  loop();
}

// --- Mouse ---

let over = false, nearTimer: ReturnType<typeof setTimeout> | undefined;
$<HTMLElement>('#log').onclick = () => window.deskpet.send('log-toggle');
function hover(e: MouseEvent): void {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const hit = dragging || !!el?.closest('.grab, #bubble, .chip');
  if (hit) {
    clearTimeout(nearTimer);
    document.body.classList.add('near');
    nearTimer = setTimeout(() => document.body.classList.remove('near'), 2500);
  }
  if (hit !== over) { over = hit; window.deskpet.send('hit', hit); }
}
document.addEventListener('mousemove', hover);
document.addEventListener('mouseleave', () => { if (!dragging && over) { over = false; window.deskpet.send('hit', false); } });

let press: { x: number; y: number; id: number } | null = null, clickTimer: ReturnType<typeof setTimeout> | undefined;
svg.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  press = { x: e.screenX, y: e.screenY, id: e.pointerId };
  svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove', (e) => {
  if (press && !dragging && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) {
    dragging = true;
    window.deskpet.send('drag', true);
    loop();
  }
});
const release = (e: PointerEvent) => {
  if (!press) return;
  press = null;
  if (dragging) { dragging = false; window.deskpet.send('drag', false); return; }
  if (e.type === 'pointercancel') return;
  // One click pets, two open the launcher.
  if (clickTimer) { clearTimeout(clickTimer); clickTimer = undefined; window.deskpet.send('open'); }
  else clickTimer = setTimeout(() => { clickTimer = undefined; window.deskpet.send('petted'); }, 240);
};
svg.addEventListener('pointerup', release);
svg.addEventListener('pointercancel', release);
document.addEventListener('contextmenu', (e) => { e.preventDefault(); window.deskpet.send('menu'); });
bubbleEl.addEventListener('click', () => { if (bubble?.kind === 'say') window.deskpet.send('dismiss'); });

// --- Orders from main ---

const on = (channel: string, fn: (...a: any[]) => void) => window.deskpet.on(channel, (...a) => { fn(...a); loop(); });
on('animate', (a: Animation, times: number) => { active = { a, times, start: performance.now() }; });
on('stop', () => { active = null; held = null; emotion = null; });
on('pose', (p: Pose, ms: number) => { held = { pose: p, until: performance.now() + ms }; });
on('emotion', (name: string, ms: number) => { emotion = { pose: EMOTIONS[name], until: performance.now() + ms }; });
on('status', (s: string) => { status = s; });
const mic = new Mic();
$<HTMLElement>('#mic').onclick = () => window.deskpet.send('listen');
on('can-listen', (v: boolean) => document.body.classList.toggle('can-listen', v));
on('talking', (v: boolean) => { aloud = v; });
on('mic', async (what: 'start' | 'stop' | 'cancel' | 'off') => {
  document.body.classList.toggle('listening', what === 'start' || (what === 'stop' && mic.on));
  if (what === 'stop' || what === 'cancel') return mic.on ? mic.stop(what === 'stop') : window.deskpet.send('heard', null, undefined, true);
  if (what !== 'start') return;
  try {
    const pcm = await mic.record();
    window.deskpet.send('heard', pcm && new Uint8Array(pcm.buffer));
  } catch (e) { window.deskpet.send('heard', null, (e as Error).message); }
});
on('busy', (v: boolean) => document.body.classList.toggle('busy', v));
on('asleep', (v: boolean) => { asleep = v; });
on('walk', (dir: number) => { walking = dir || 0; });
/** Keeps the menu bar's picture of the pet up to date. */
let pictured = '';
async function picture(): Promise<void> {
  const key = `${document.body.dataset.character} ${stage}`;
  if (key === pictured || stage < 0) return;
  pictured = key;
  const mac = navigator.userAgent.includes('Mac'), root = $<SVGGElement>('#root');
  try {
    const both = await Promise.all([icon(root, art, mac, false), icon(root, art, mac, true)]);
    if (key === pictured) window.deskpet.send('icon', ...both);
  } catch { pictured = ''; }
}
on('faded', (v: boolean) => document.body.classList.toggle('faded', v));
on('bubble', showBubble);
on('character', dress);
on('layout', ({ flip, shift, scale, lift }: { flip: boolean; shift: number; scale: number; lift: number }) => {
  svg.style.setProperty('--k', String(scale));
  document.body.classList.toggle('giant', scale > 1.5);
  bubbleEl.style.setProperty('--lift', `${lift}px`);
  document.body.classList.toggle('flip', flip);
  bubbleEl.style.setProperty('--shift', `${shift}px`);
  reportRect();
});
on('life', (l: { mood: string; stage: number; asleep: boolean }) => {
  mood = MOODS[l.mood] ?? {};
  asleep = l.asleep;
  document.body.classList.toggle('wilting', l.mood === 'wilting');
  document.body.classList.toggle('raging', l.mood === 'raging');
  if (l.stage !== stage) { stage = l.stage; grow(); }
  void picture();
});
dress('sprig');
loop();
