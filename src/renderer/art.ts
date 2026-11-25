// How each character is drawn. Every one answers to the same joints; the anchors say where they turn.
import type { CharacterId } from '../shared/characters.ts';

export interface Art {
  /** Needs groups legL, legR, plant, armL, armR and shapes blushL, blushR. Grabbable parts carry class "grab". */
  svg: string;
  /** What the canopy joint sways, per growth stage, and the whole body's size at that stage. */
  stages: string[];
  sizes: number[];
  crown: number;
  legs: [string, string];
  arms: [string, string];
  eyes: [[number, number], [number, number]];
  eye: string;
  mouth: number;
}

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

const sprig: Art = {
  svg: `
  <g id="legL"><path class="line" fill="var(--pot)" d="M56 168v10q-8 1-8 6h18v-16z"/></g>
  <g id="legR"><path class="line" fill="var(--pot)" d="M94 168v10q8 1 8 6H84v-16z"/></g>
  <g id="plant" class="grab"></g>
  <g class="grab">
    <g id="armL"><path class="line" fill="none" d="M0 0q-3 12 0 20" style="stroke-width:5"/>${leaf(0, 18, 180, 0.5)}</g>
    <g id="armR"><path class="line" fill="none" d="M0 0q3 12 0 20" style="stroke-width:5"/>${leaf(0, 18, 180, 0.5)}</g>
    <path class="line" fill="var(--pot)" d="M39 114h72l-7 50q-1 8-9 8H55q-8 0-9-8z"/>
    <path fill="none" stroke="var(--pot-lit)" stroke-width="4" stroke-linecap="round" d="M47 124l3 24"/>
    <rect class="line" x="33" y="102" width="84" height="15" rx="6" fill="var(--pot-lit)"/>
    <circle id="blushL" cx="53" cy="150" r="6" fill="#f2836b"/><circle id="blushR" cx="97" cy="150" r="6" fill="#f2836b"/>
  </g>`,
  stages: PLANTS,
  sizes: [1, 1, 1, 1],
  crown: 104,
  legs: ['57 168', '93 168'],
  arms: ['41 130', '109 130'],
  eyes: [[62, 137], [88, 137]],
  eye: '<ellipse rx="7.5" ry="9" fill="#fffaf0"/><circle class="pupil" r="4.6" fill="var(--face)"/><circle class="pupil" cx="1.6" cy="-1.8" r="1.5" fill="#fff"/>',
  mouth: 153,
};

const yuzu = (x: number, y: number, r: number) =>
  `<circle class="line" cx="${x}" cy="${y}" r="${r}" fill="#f9b53c"/><path fill="none" stroke="#ffdc8a" stroke-width="3" stroke-linecap="round" d="M${x - r * 0.5} ${y - r * 0.15}q${r * 0.1} ${-r * 0.35} ${r * 0.4} ${-r * 0.4}"/>` +
  `<g transform="translate(${x} ${y - r + 1})">${leaf(0, 0, 62, 0.34)}</g>`;
const TUFT = '<path class="line" fill="var(--fur-dark)" d="M66 78q0-9 5-12 1 5 3 7 1-7 6-9 0 6 2 8 2-3 5-3-2 5-2 9z"/>';
const TOWEL = '<path class="line" fill="#fffaf0" d="M52 76q0-9 8-9h30q8 0 8 9z"/><path fill="none" stroke="#7fb4cf" stroke-width="3" d="M60 68v7M90 68v7"/>';

const capybara: Art = {
  svg: `
  <g id="legL"><path class="line" fill="var(--fur-dark)" d="M50 168v9q-9 1-9 7h23v-16z"/></g>
  <g id="legR"><path class="line" fill="var(--fur-dark)" d="M100 168v9q9 1 9 7H86v-16z"/></g>
  <g class="grab">
    <path class="line" fill="var(--fur)" d="M75 108c32 0 42 18 42 40 0 20-14 28-42 28s-42-8-42-28c0-22 10-40 42-40z"/>
    <path fill="var(--fur-lit)" d="M75 140c17 0 24 8 24 18s-8 14-24 14-24-4-24-14 7-18 24-18z"/>
  </g>
  <g class="grab">
    <path class="line" fill="var(--fur-dark)" d="M49 84c-8-2-11-13-6-17 8 0 13 6 14 13z"/>
    <path class="line" fill="var(--fur-dark)" d="M101 84c8-2 11-13 6-17-8 0-13 6-14 13z"/>
    <path class="line" fill="var(--fur)" d="M62 75h26c12 0 18 7 19 18l4 16c5 6 7 13 6 20-1 13-11 20-26 20H59c-15 0-25-7-26-20-1-7 1-14 6-20l4-16c1-11 7-18 19-18z"/>
    <path fill="none" stroke="var(--fur-lit)" stroke-width="3.5" stroke-linecap="round" d="M52 84q4-5 11-5"/>
    <path fill="var(--muzzle)" d="M58 103h34c13 0 21 9 21 22 0 14-9 21-23 21H60c-14 0-23-7-23-21 0-13 8-22 21-22z"/>
    <path fill="none" stroke="var(--face)" stroke-width="3.8" stroke-linecap="round" d="M61 113l-4 2.5M89 113l4 2.5"/>
    <path fill="none" stroke="var(--face)" stroke-width="2.2" stroke-linecap="round" d="M75 124v10"/>
    <circle id="blushL" cx="43" cy="109" r="5.5" fill="#ee7f63"/><circle id="blushR" cx="107" cy="109" r="5.5" fill="#ee7f63"/>
  </g>
  <g id="plant" class="grab"></g>
  <g class="grab">
    <g id="armL"><path class="line" fill="var(--fur-dark)" d="M-7 0q-4 14-2 20 2 5 9 5t8-6q1-8-1-19 -7-6-14 0z"/></g>
    <g id="armR"><path class="line" fill="var(--fur-dark)" d="M7 0q4 14 2 20-2 5-9 5t-8-6q-1-8 1-19 7-6 14 0z"/></g>
  </g>`,
  stages: [TUFT, yuzu(75, 63, 13), yuzu(75, 63, 13) + yuzu(77, 42, 9.5), TOWEL + yuzu(75, 54, 14) + yuzu(77, 31, 10.5) + yuzu(75, 14, 7.5)],
  sizes: [0.78, 0.9, 1, 1],
  crown: 76,
  legs: ['52 168', '98 168'],
  arms: ['40 146', '110 146'],
  eyes: [[51, 95], [99, 95]],
  eye: '<ellipse class="pupil" rx="4.4" ry="5" fill="var(--face)"/><circle class="pupil" cx="1.4" cy="-.4" r="1.5" fill="#fff"/><path d="M-5.4-6H5.4V-2.6Q0-4.6-5.4-1.9Z" fill="var(--fur)"/><path fill="none" stroke="var(--face)" stroke-width="2.2" stroke-linecap="round" d="M-6-1.8Q0-4.6 6-2.4"/>',
  mouth: 134,
};

export const ART: Record<CharacterId, Art> = { sprig, capybara };
