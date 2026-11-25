// How each character is drawn. Every one answers to the same joints; the anchors say where they turn.
import type { CharacterId } from '../shared/characters.ts';

export interface Art {
  /** Needs groups legL, legR, plant, armL, armR and shapes blushL, blushR. Grabbable parts carry class "grab". */
  svg: string;
  /** Fills a group with id body, per growth stage, for characters that change shape. */
  bodies?: string[];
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

const TRUNK = '<path class="line" fill="var(--bark)" d="M50 154q7-12 4-32-3-22 6-32h30q9 10 6 32-3 20 4 32z"/><path fill="none" stroke="var(--bark-lit)" stroke-width="3" stroke-linecap="round" d="M60 108q-1 10 1 18M91 142q2 5 4 8"/>';
const BULB = '<path class="line" fill="var(--sprout)" d="M75 90c20 0 28 24 28 44 0 9-3 16-7 20H54c-4-4-7-11-7-20 0-20 8-44 28-44z"/><path fill="none" stroke="var(--sprout-lit)" stroke-width="4" stroke-linecap="round" d="M55 124q2-14 8-21"/>';

const sprig: Art = {
  svg: `
  <g id="legL"><path class="line" fill="var(--bark)" d="M58 166q3 9-2 12-9 1-10 6h20q4-10 4-18z"/></g>
  <g id="legR"><path class="line" fill="var(--bark)" d="M92 166q-3 9 2 12 9 1 10 6H84q-4-10-4-18z"/></g>
  <g id="body" class="grab"></g>
  <g id="plant" class="grab"></g>
  <g class="grab">
    <path class="line" fill="var(--pot)" d="M43 154h64l-6 15q-1 4-5 4H54q-4 0-5-4z"/>
    <rect class="line" x="38" y="149" width="74" height="9" rx="4" fill="var(--pot-lit)"/>
    <g id="armL"><path class="line" fill="none" d="M0 0q-4 12 0 20" style="stroke-width:6"/>${leaf(0, 17, 180, 0.6)}</g>
    <g id="armR"><path class="line" fill="none" d="M0 0q4 12 0 20" style="stroke-width:6"/>${leaf(0, 17, 180, 0.6)}</g>
    <circle id="blushL" cx="58" cy="130" r="5" fill="#f2836b"/><circle id="blushR" cx="92" cy="130" r="5" fill="#f2836b"/>
  </g>`,
  bodies: [BULB, TRUNK, TRUNK, TRUNK],
  stages: [
    leaf(73, 96, -44, 1.25) + leaf(77, 96, 42, 1.1),
    leaf(58, 92, -64, 0.9) + leaf(92, 92, 62, 0.9) + pad(74, 82, 29),
    pad(44, 88, 18) + pad(106, 87, 17) + pad(74, 80, 36),
    pad(38, 86, 22) + pad(112, 84, 21) + pad(74, 81, 36) + pad(77, 46, 29) + bloom(62, 40) + bloom(90, 46) + bloom(54, 75) + bloom(96, 77) + bloom(32, 84) + bloom(116, 80),
  ],
  sizes: [0.85, 0.92, 1, 1],
  crown: 96,
  legs: ['58 168', '92 168'],
  arms: ['54 130', '96 130'],
  eyes: [[65, 118], [85, 118]],
  eye: '<ellipse rx="7" ry="8.4" fill="#fffaf0"/><circle class="pupil" r="4.4" fill="var(--face)"/><circle class="pupil" cx="1.5" cy="-1.7" r="1.5" fill="#fff"/>',
  mouth: 133,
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
