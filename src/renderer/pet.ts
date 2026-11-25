import { ANIMATIONS, EMOTIONS, JOINT_NAMES, REST, samplePose, type Animation, type Joint, type Pose, type Prop } from '../shared/rig.ts';
import type { CharacterId } from '../shared/characters.ts';
import { ART } from './art.ts';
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
  tub: `<path class="line" fill="#c98f57" d="M20 142h110l-9 38q-1 5-7 5H36q-6 0-7-5z"/><path fill="none" stroke="#8d5c34" stroke-width="2" d="M48 144l3 40M75 144v40M102 144l-3 40"/><path class="line" fill="none" d="M24 160h102" style="stroke-width:4"/><ellipse class="line" cx="75" cy="142" rx="55" ry="7" fill="#9fd8e6"/>${[18, 132].map((x) => `<path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85" d="M${x} 128q-7-8 0-15t0-15"/>`).join('')}`,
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
let talkingUntil = 0;
let shownProp: Prop = 'none';
const pose = { ...REST };

const MOODS: Record<string, Pose> = {
  happy: { smile: 0.8 }, content: {}, thirsty: { smile: -0.1, canopy: 8 }, tired: { eyes: 0.6, smile: 0.1 },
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
  if (now < talkingUntil) {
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
  const m = art.mouth, bend = p.smile * 6, gap = p.mouth * 10;
  set('mouth', 'd', gap > 0.6 ? `M68 ${m}Q75 ${m + bend * 0.3} 82 ${m}Q75 ${m + bend + gap * 1.4} 68 ${m}Z` : `M68 ${m}Q75 ${m + bend} 82 ${m}`);
  set('mouth', 'fill', gap > 0.6 ? '#7b2d35' : 'none');
  set('blushL', 'opacity', String(p.blush * 0.75));
  set('blushR', 'opacity', String(p.blush * 0.75));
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
  window.sprig.send('bubble-rect', bubble ? { x: Math.floor(r.x), y: Math.floor(r.y) - 10, width: Math.ceil(r.width), height: Math.ceil(r.height) + 20 } : null);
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
    const buttons = b.choices.map((c) => button(c, () => window.sprig.send('answer', b.id, c)));
    if (b.input) buttons.push(button('Reply…', () => window.sprig.send('reply')));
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

let over = false;
function hover(e: MouseEvent): void {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const hit = dragging || !!el?.closest('.grab, #bubble');
  if (hit !== over) { over = hit; window.sprig.send('hit', hit); }
}
document.addEventListener('mousemove', hover);
document.addEventListener('mouseleave', () => { if (!dragging && over) { over = false; window.sprig.send('hit', false); } });

let press: { x: number; y: number; id: number } | null = null, clickTimer: ReturnType<typeof setTimeout> | undefined;
svg.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  press = { x: e.screenX, y: e.screenY, id: e.pointerId };
  svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove', (e) => {
  if (press && !dragging && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) {
    dragging = true;
    window.sprig.send('drag', true);
    loop();
  }
});
const release = (e: PointerEvent) => {
  if (!press) return;
  press = null;
  if (dragging) { dragging = false; window.sprig.send('drag', false); return; }
  if (e.type === 'pointercancel') return;
  // One click pets, two open the launcher.
  if (clickTimer) { clearTimeout(clickTimer); clickTimer = undefined; window.sprig.send('open'); }
  else clickTimer = setTimeout(() => { clickTimer = undefined; window.sprig.send('petted'); }, 240);
};
svg.addEventListener('pointerup', release);
svg.addEventListener('pointercancel', release);
document.addEventListener('contextmenu', (e) => { e.preventDefault(); window.sprig.send('menu'); });
bubbleEl.addEventListener('click', () => { if (bubble?.kind === 'say') window.sprig.send('dismiss'); });

// --- Orders from main ---

const on = (channel: string, fn: (...a: any[]) => void) => window.sprig.on(channel, (...a) => { fn(...a); loop(); });
on('animate', (a: Animation, times: number) => { active = { a, times, start: performance.now() }; });
on('stop', () => { active = null; held = null; emotion = null; });
on('pose', (p: Pose, ms: number) => { held = { pose: p, until: performance.now() + ms }; });
on('emotion', (name: string, ms: number) => { emotion = { pose: EMOTIONS[name], until: performance.now() + ms }; });
on('status', (s: string) => { status = s; });
on('asleep', (v: boolean) => { asleep = v; });
on('walk', (dir: number) => { walking = dir || 0; });
on('bubble', showBubble);
on('character', dress);
on('layout', ({ flip, shift }: { flip: boolean; shift: number }) => {
  document.body.classList.toggle('flip', flip);
  bubbleEl.style.setProperty('--shift', `${shift}px`);
  reportRect();
});
on('life', (l: { mood: string; stage: number; asleep: boolean }) => {
  mood = MOODS[l.mood] ?? {};
  asleep = l.asleep;
  document.body.classList.toggle('wilting', l.mood === 'wilting');
  if (l.stage !== stage) { stage = l.stage; grow(); }
});
dress('sprig');
loop();
