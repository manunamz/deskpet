import { ANIMATIONS, EMOTIONS, JOINT_NAMES, REST, samplePose, type Animation, type Joint, type Pose, type Prop } from '../shared/rig.ts';
import type { Bubble } from '../main/speech.ts';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const svg = $<SVGSVGElement>('#pet');

const pad = (x: number, y: number, r: number) =>
  `<path class="line" fill="var(--leaf)" d="M${x - r} ${y + r * 0.35}q${-r * 0.35} ${-r * 0.65} ${r * 0.35} ${-r * 0.75}q${r * 0.2} ${-r * 0.6} ${r * 0.75} ${-r * 0.35}q${r * 0.6} ${-r * 0.3} ${r * 0.75} ${r * 0.3}q${r * 0.5} ${r * 0.2} ${r * 0.15} ${r * 0.8}z"/>` +
  `<path fill="none" stroke="var(--leaf-lit)" stroke-width="3.5" stroke-linecap="round" d="M${x - r * 0.45} ${y - r * 0.2}q${r * 0.25} ${-r * 0.4} ${r * 0.6} ${-r * 0.25}"/>`;
const leaf = (x: number, y: number, turn: number, s = 1) =>
  `<path class="line" fill="var(--leaf)" transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" d="M0 0C-13-8-12-25 0-35 12-25 13-8 0 0Z"/>`;
const bloom = (x: number, y: number) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-3.6" r="3" fill="var(--bloom)" transform="rotate(${a})"/>`).join('')}<circle r="2" fill="#ffe08a"/></g>`;

const PLANTS = [
  `<path class="line" fill="none" d="M75 104q-2-10 0-20" style="stroke:var(--ink);stroke-width:7"/><path fill="none" stroke="var(--leaf)" stroke-width="3" d="M75 104q-2-10 0-20"/>${leaf(75, 86, -52)}${leaf(75, 86, 48, 0.9)}`,
  `<path class="line" fill="var(--bark)" d="M70 104q2-28-1-54h9q-1 26 2 54z"/>${leaf(70, 80, -66, 0.8)}${leaf(79, 74, 62, 0.8)}${pad(74, 48, 25)}`,
  `<path class="line" fill="var(--bark)" d="M66 104q4-18-2-34 2-18 10-30h8q-7 14-6 30 4 16 8 34z"/><path class="line" fill="none" d="M74 72q14-2 22-8" style="stroke-width:5"/>${pad(101, 60, 19)}${pad(72, 34, 28)}`,
  `<path class="line" fill="var(--bark)" d="M60 104q10-12 2-30-8-22 12-40h9q-13 20-6 36 8 18 12 34z"/><path class="line" fill="none" d="M76 66q14 0 24-8M64 78q-16 0-24-8" style="stroke-width:5"/>${pad(108, 55, 22)}${pad(34, 64, 19)}${pad(78, 24, 31)}${bloom(64, 16)}${bloom(92, 22)}${bloom(112, 50)}${bloom(32, 60)}`,
];

const drop = '<path class="line" fill="#69b9e8" d="M0-8C6 0 7 3 7 6a7 7 0 0 1-14 0C-7 3-6 0 0-8Z"/>';
const PROP_ART: Record<Prop, string> = {
  none: '',
  water: `<g class="float" transform="translate(52 22)">${drop}</g><g class="float" transform="translate(98 34)">${drop}</g><g class="float" transform="translate(76 8)">${drop}</g>`,
  sun: `<g transform="translate(22 24)"><g class="turn">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path class="line" d="M0-17v-7" transform="rotate(${a})"/>`).join('')}</g><circle class="line" r="12" fill="#ffd45e"/></g>`,
  zzz: ['112 92', '123 76', '135 58'].map((p, i) => `<text class="float" transform="translate(${p})" font-size="${13 + i * 4}" font-weight="800" fill="#fff" stroke="#22333b" stroke-width="3" paint-order="stroke">z</text>`).join(''),
  heart: ['18 88', '128 80'].map((p) => `<path class="line float" fill="#ef6f7c" transform="translate(${p})" d="M0 9C-14-2-8-11 0-5 8-11 14-2 0 9Z"/>`).join(''),
  note: ['16 80', '130 70'].map((p) => `<text class="float" transform="translate(${p})" font-size="24" fill="#fff" stroke="#22333b" stroke-width="3" paint-order="stroke">♪</text>`).join(''),
  dots: [0, 1, 2].map((i) => `<circle class="line float" cx="${116 + i * 12}" cy="${92 - i * 5}" r="${3.5 + i}" fill="#fffaf0"/>`).join(''),
  bang: '<text x="122" y="90" font-size="36" font-weight="900" fill="#ffd45e" stroke="#22333b" stroke-width="4" paint-order="stroke">!</text>',
  sparkle: ['18 70', '132 62', '122 22'].map((p) => `<path class="line float" fill="#ffe08a" transform="translate(${p})" d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3Z"/>`).join(''),
};

svg.innerHTML = `
<g id="root">
  <g id="legL"><path class="line" fill="var(--pot)" d="M56 168v10q-8 1-8 6h18v-16z"/></g>
  <g id="legR"><path class="line" fill="var(--pot)" d="M94 168v10q8 1 8 6H84v-16z"/></g>
  <g id="plant" class="grab"></g>
  <g class="grab">
    <g id="armL"><path class="line" fill="none" d="M0 0q-3 12 0 20" style="stroke-width:5"/>${leaf(0, 18, 180, 0.5)}</g>
    <g id="armR"><path class="line" fill="none" d="M0 0q3 12 0 20" style="stroke-width:5"/>${leaf(0, 18, 180, 0.5)}</g>
    <path class="line" fill="var(--pot)" d="M39 114h72l-7 50q-1 8-9 8H55q-8 0-9-8z"/>
    <path fill="none" stroke="var(--pot-lit)" stroke-width="4" stroke-linecap="round" d="M47 124l3 24"/>
    <rect class="line" x="33" y="102" width="84" height="15" rx="6" fill="var(--pot-lit)"/>
    <g id="face">
      <circle id="blushL" cx="53" cy="150" r="6" fill="#f2836b"/><circle id="blushR" cx="97" cy="150" r="6" fill="#f2836b"/>
      <g id="eyeL"><ellipse rx="7.5" ry="9" fill="#fffaf0"/><circle class="pupil" r="4.6" fill="var(--face)"/><circle class="pupil" cx="1.6" cy="-1.8" r="1.5" fill="#fff"/></g>
      <g id="eyeR"><ellipse rx="7.5" ry="9" fill="#fffaf0"/><circle class="pupil" r="4.6" fill="var(--face)"/><circle class="pupil" cx="1.6" cy="-1.8" r="1.5" fill="#fff"/></g>
      <path id="lidL" class="lid" d="M55 138q7 5 14 0"/><path id="lidR" class="lid" d="M81 138q7 5 14 0"/>
      <path id="browL" stroke="var(--face)" stroke-width="2.6" stroke-linecap="round" d="M-6 0H6"/><path id="browR" stroke="var(--face)" stroke-width="2.6" stroke-linecap="round" d="M-6 0H6"/>
      <path id="mouth" stroke="var(--face)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </g>
</g>
<g id="prop"></g>`;

const part = Object.fromEntries(['root', 'legL', 'legR', 'plant', 'armL', 'armR', 'eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR', 'mouth', 'blushL', 'blushR', 'prop'].map((id) => [id, $<SVGElement>('#' + id)]));
const set = (id: string, attr: string, v: string) => part[id].setAttribute(attr, v);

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
  const wide = 2 - p.squash;
  set('root', 'transform', `translate(${p.x} ${p.y}) rotate(${p.lean} 75 184) rotate(${p.spin} 75 130) translate(75 184) scale(${wide} ${p.squash}) translate(-75 -184)`);
  set('legL', 'transform', `rotate(${p.legL} 57 168)`);
  set('legR', 'transform', `rotate(${p.legR} 93 168)`);
  set('plant', 'transform', `translate(75 104) rotate(${p.canopy}) scale(${p.fluff}) translate(-75 -104)`);
  set('armL', 'transform', `translate(41 130) rotate(${p.armL + 18})`);
  set('armR', 'transform', `translate(109 130) rotate(${-p.armR - 18})`);
  const open = Math.max(0.08, p.eyes);
  for (const [id, x] of [['eyeL', 62], ['eyeR', 88]] as const) {
    set(id, 'transform', `translate(${x} 137) scale(1 ${open})`);
    for (const c of part[id].querySelectorAll('.pupil')) c.setAttribute('transform', `translate(${p.lookX * 2.6} ${p.lookY * 3.2})`);
  }
  const shut = p.eyes < 0.18;
  for (const id of ['eyeL', 'eyeR']) set(id, 'visibility', shut ? 'hidden' : 'visible');
  for (const id of ['lidL', 'lidR']) set(id, 'visibility', shut ? 'visible' : 'hidden');
  const browShown = String(Math.min(1, Math.abs(p.brow) * 3));
  set('browL', 'transform', `translate(62 ${125 - Math.max(0, open - 1) * 8}) rotate(${p.brow * 20})`);
  set('browR', 'transform', `translate(88 ${125 - Math.max(0, open - 1) * 8}) rotate(${-p.brow * 20})`);
  set('browL', 'opacity', browShown);
  set('browR', 'opacity', browShown);
  const bend = p.smile * 6, gap = p.mouth * 10;
  set('mouth', 'd', gap > 0.6 ? `M68 153Q75 ${153 + bend * 0.3} 82 153Q75 ${153 + bend + gap * 1.4} 68 153Z` : `M68 153Q75 ${153 + bend} 82 153`);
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
on('layout', ({ flip, shift }: { flip: boolean; shift: number }) => {
  document.body.classList.toggle('flip', flip);
  bubbleEl.style.setProperty('--shift', `${shift}px`);
  reportRect();
});
on('life', (l: { mood: string; stage: number; asleep: boolean }) => {
  mood = MOODS[l.mood] ?? {};
  asleep = l.asleep;
  document.body.classList.toggle('wilting', l.mood === 'wilting');
  if (l.stage !== stage) { stage = l.stage; part.plant.innerHTML = PLANTS[stage]; }
});
part.plant.innerHTML = PLANTS[0];
loop();
