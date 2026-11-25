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
  /** Speaks with shapes gape and beak of its own, at this height, instead of a drawn mouth. */
  beak?: true;
}

/** The eyes everyone has. */
const EYE = '<ellipse class="pupil" rx="5.4" ry="7.2" fill="var(--face)"/><circle class="pupil" cx="1.9" cy="-2.9" r="1.85" fill="#fff"/>';

export const blade = (x: number, y: number, turn: number, size = 1, fill = 'var(--leaf)') =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><path class="line" fill="${fill}" d="M0 2C-8-8-7-25 1-42 7-25 8-8 0 2Z"/><path fill="none" stroke="var(--leaf-lit)" stroke-width="2" stroke-linecap="round" d="M0-6q1-12 1-22"/></g>`;
/** A straight, jointed, flat-cut stalk standing in the dish. */
const stalk = (x: number, top: number, w: number, joints: number[]) =>
  `<path class="line" fill="var(--cane)" d="M${x - w / 2} ${top}V158H${x + w / 2}V${top}z"/>` +
  `<path fill="none" stroke="var(--cane-lit)" stroke-width="${w * 0.16}" stroke-linecap="round" d="M${x - w * 0.27} ${top + 9}V148"/>` +
  joints.map((y) => `<rect class="line" x="${x - w / 2 - 2}" y="${y - 2.5}" width="${w + 4}" height="5" rx="2.5" fill="var(--cane-dark)"/>`).join('') +
  `<ellipse class="line" cx="${x}" cy="${top}" rx="${w / 2}" ry="${Math.max(3, w * 0.12)}" fill="var(--cane-cut)"/>`;
const tuft = (x: number, y: number, size: number) => blade(x, y, -62, size * 0.85) + blade(x, y, 58, size * 0.85) + blade(x, y, -22, size) + blade(x, y, 24, size * 0.95);
const ribbon = (fill: string) => `<rect class="line" x="50" y="142" width="50" height="7" rx="2" fill="${fill}"/><path class="line" fill="${fill}" d="M75 145l-13-7v14zM75 145l13-7v14z"/><circle class="line" cx="75" cy="145" r="4" fill="${fill}"/>`;

const leaf = (x: number, y: number, turn: number, s = 1) =>
  `<path class="line" fill="var(--leaf)" transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" d="M0 0C-13-8-12-25 0-35 12-25 13-8 0 0Z"/>`;
const bloom = (x: number, y: number) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-3.6" r="3" fill="var(--bloom)" transform="rotate(${a})"/>`).join('')}<circle r="2" fill="#ffe08a"/></g>`;

const branch = (d: string, w: number) => `<path fill="none" stroke="var(--ink)" stroke-width="${w + 4.8}" stroke-linecap="round" d="${d}"/><path fill="none" stroke="var(--cane)" stroke-width="${w}" stroke-linecap="round" d="${d}"/>`;

const sprig: Art = {
  svg: `
  <g id="legL"><path class="line" fill="var(--bark)" d="M58 166q3 9-2 12-9 1-10 6h20q4-10 4-18z"/></g>
  <g id="legR"><path class="line" fill="var(--bark)" d="M92 166q-3 9 2 12 9 1 10 6H84q-4-10-4-18z"/></g>
  <g id="body" class="grab core"></g>
  <g id="plant" class="grab"></g>
  <g class="grab">
    <path fill="none" stroke="var(--ink)" stroke-width="8" stroke-linecap="round" d="M34 156q41-8 82 0"/><path fill="none" stroke="var(--leaf-lit)" stroke-width="4" stroke-linecap="round" d="M34 156q41-8 82 0"/>
    <path class="line" fill="var(--pot)" d="M30 173h14v6H32zM106 173h14l-2 6h-12z"/>
    <path class="line" fill="var(--pot)" d="M24 160h102l-7 13q-1 2-4 2H35q-3 0-4-2z"/>
    <rect class="line" x="20" y="155" width="110" height="7" rx="3" fill="var(--pot-lit)"/>
    <path fill="none" stroke="var(--pot-lit)" stroke-width="2.4" stroke-linecap="round" d="M44 168h26"/>
    <g id="armL">${branch('M0 0q-4 9-1 15', 4)}${blade(-1, 14, 190, 0.5)}${blade(-1, 14, 238, 0.36)}</g>
    <g id="armR">${branch('M0 0q4 9 1 15', 4)}${blade(1, 14, 170, 0.5)}${blade(1, 14, 122, 0.36)}</g>
    <ellipse id="blushL" cx="59" cy="130" rx="5.4" ry="3.3" fill="#f2836b"/><ellipse id="blushR" cx="91" cy="130" rx="5.4" ry="3.3" fill="#f2836b"/>
  </g>`,
  bodies: [
    stalk(75, 98, 42, [150]),
    stalk(108, 84, 15, [104, 130]) + tuft(108, 84, 0.5) + stalk(75, 92, 44, [104]),
    stalk(42, 62, 16, [82, 108, 134]) + tuft(42, 62, 0.6) + stalk(109, 82, 16, [102, 128]) + tuft(109, 82, 0.5) + stalk(75, 88, 44, [102]) + ribbon('#e2574c'),
    stalk(48, 50, 15, [70, 96, 122]) + tuft(48, 50, 0.62) + stalk(102, 32, 15, [54, 82, 110]) + tuft(102, 32, 0.62) +
      stalk(32, 92, 15, [112, 136]) + tuft(32, 92, 0.48) + stalk(119, 74, 15, [94, 122]) + tuft(119, 74, 0.5) + stalk(75, 88, 44, [102]) + ribbon('#e2574c'),
  ],
  stages: [
    blade(75, 98, -28, 0.8) + blade(75, 98, 26, 0.95),
    blade(75, 92, -52, 0.8) + blade(75, 92, 48, 0.8) + blade(75, 92, -4, 1),
    blade(75, 88, -64, 0.8) + blade(75, 88, 62, 0.75) + blade(75, 88, -26, 1) + blade(75, 88, 22, 1.05),
    blade(75, 88, -68, 0.8) + blade(75, 88, 66, 0.8) + blade(75, 88, -34, 0.95) + blade(75, 88, 34, 0.95) + blade(75, 88, 0, 1.1),
  ],
  sizes: [0.85, 0.92, 1, 1],
  crown: 92,
  legs: ['58 168', '92 168'],
  arms: ['54 130', '96 130'],
  eyes: [[65, 118], [85, 118]],
  eye: EYE,
  mouth: 132,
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
    <ellipse id="blushL" cx="43" cy="109" rx="5.4" ry="3.3" fill="#ee7f63"/><ellipse id="blushR" cx="107" cy="109" rx="5.4" ry="3.3" fill="#ee7f63"/>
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
  eye: EYE,
  mouth: 134,
};

const mirror = 'transform="matrix(-1 0 0 1 150 0)"';
const both = (part: string) => part + `<g ${mirror}>${part}</g>`;

const dragon: Art = {
  svg: `
  <g class="grab">${both('<path class="line" fill="var(--wing)" d="M52 128Q24 78-24 74-8 92-14 110 2 106 8 124 20 116 28 136 36 132 50 150Z"/><path fill="none" stroke="var(--scale-dark)" stroke-width="2.4" stroke-linecap="round" d="M50 130Q22 92-12 84M50 134Q28 108-2 108M50 138Q36 122 18 122"/>')}
    <path class="line" fill="var(--scale)" d="M102 168q28 6 34-14l8 2-4-15-13 8 5 3q-8 14-30 6z"/></g>
  <g id="legL"><path class="line" fill="var(--scale-dark)" d="M52 164v12q-9 2-9 8h24v-18z"/></g>
  <g id="legR"><path class="line" fill="var(--scale-dark)" d="M98 164v12q9 2 9 8H83v-18z"/></g>
  <g class="grab">
    <path class="line" fill="var(--scale)" d="M75 112c26 0 36 18 36 38 0 18-12 26-36 26s-36-8-36-26c0-20 10-38 36-38z"/>
    <path fill="var(--belly)" d="M75 132c15 0 21 10 21 22s-7 19-21 19-21-7-21-19 6-22 21-22z"/>
    <path fill="none" stroke="#d99c57" stroke-width="2.4" stroke-linecap="round" d="M59 148h32M57 158h36M62 167h26"/>
  </g>
  <g id="plant" class="grab"></g>
  <g class="grab core">
    <path class="line" fill="var(--scale)" d="M75 70c27 0 39 13 39 31 0 8 5 11 4 20-2 13-17 20-43 20s-41-7-43-20c-1-9 4-12 4-20 0-18 12-31 39-31z"/>
    <path fill="var(--belly)" d="M75 112c20 0 34 4 34 13 0 8-14 12-34 12s-34-4-34-12c0-9 14-13 34-13z"/>
    <ellipse cx="64" cy="117" rx="3" ry="2.2" fill="var(--face)"/><ellipse cx="86" cy="117" rx="3" ry="2.2" fill="var(--face)"/>
    <path class="line" fill="var(--scale-dark)" d="M68 80l7-8 7 8-7 6z"/>
    <ellipse id="blushL" cx="45" cy="115" rx="5.4" ry="3.3" fill="#ffb27a"/><ellipse id="blushR" cx="105" cy="115" rx="5.4" ry="3.3" fill="#ffb27a"/>
  </g>
  <g class="grab">
    <g id="armL"><path class="line" fill="var(--scale-dark)" d="M-6 0q-4 12-2 17 2 5 8 5t7-6q1-8-1-16-6-6-12 0z"/></g>
    <g id="armR"><path class="line" fill="var(--scale-dark)" d="M6 0q4 12 2 17-2 5-8 5t-7-6q-1-8 1-16 6-6 12 0z"/></g>
  </g>`,
  stages: [
    both('<path class="line" fill="var(--belly)" d="M47 82q-3-8 1-13 7 2 10 8z"/>'),
    both('<path class="line" fill="var(--belly)" d="M45 84q-9-12-5-25 12 6 17 18z"/>'),
    both('<path class="line" fill="var(--belly)" d="M44 86Q26 74 30 50q8 18 27 27z"/>') + '<path class="line" fill="var(--wing)" d="M66 74l4-13 5 8 5-8 4 13z"/>',
    both('<path class="line" fill="#ffd45e" d="M44 86Q18 74 26 42q4 24 31 35z"/><path class="line" fill="#ffd45e" d="M36 98l-14-6 13-6z"/>') + '<path class="line" fill="var(--wing)" d="M60 74l3-13 7 6 5-13 5 13 7-6 3 13z"/>',
  ],
  // Age changes its horns, never its size. Size is a matter of temper.
  sizes: [0.85, 0.85, 0.85, 0.85],
  crown: 86,
  legs: ['54 166', '96 166'],
  arms: ['44 146', '106 146'],
  eyes: [[56, 100], [94, 100]],
  eye: EYE,
  mouth: 126,
};

const frond = (x: number, y: number, turn: number, s: number) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path class="line" fill="var(--axo-dark)" d="M-4 0Q-9-14-5-26L-10-29-4-32 0-42 4-32 10-29 5-26Q9-14 4 0Z"/></g>`;
const gills = (s: number) => both(frond(42, 98, -36, s) + frond(36, 110, -68, s) + frond(38, 122, -100, s));

const axolotl: Art = {
  svg: `
  <g class="grab"><path class="line" fill="var(--axo-dark)" d="M98 158q34 8 40-26-14 4-18 10-10 8-22 4z"/></g>
  <g id="legL"><path class="line" fill="var(--axo)" d="M54 166v10q-10 2-9 8h21v-18z"/></g>
  <g id="legR"><path class="line" fill="var(--axo)" d="M96 166v10q10 2 9 8H84v-18z"/></g>
  <g class="grab"><path class="line" fill="var(--axo)" d="M75 120c24 0 34 14 34 32 0 17-12 24-34 24s-34-7-34-24c0-18 10-32 34-32z"/><path fill="#fbd9df" d="M75 140c14 0 20 8 20 17s-7 15-20 15-20-6-20-15 6-17 20-17z"/></g>
  <g id="plant" class="grab"></g>
  <g class="grab core">
    <path class="line" fill="var(--axo)" d="M75 76c30 0 46 14 46 34 0 18-18 28-46 28s-46-10-46-28c0-20 16-34 46-34z"/>
    <path fill="none" stroke="#fbd9df" stroke-width="4" stroke-linecap="round" d="M46 90q7-6 16-7"/>
    <ellipse id="blushL" cx="42" cy="119" rx="5.4" ry="3.3" fill="#e8557f"/><ellipse id="blushR" cx="108" cy="119" rx="5.4" ry="3.3" fill="#e8557f"/>
  </g>
  <g class="grab">
    <g id="armL"><path class="line" fill="var(--axo)" d="M-5 0q-5 11-4 16 3 5 8 4t6-6q0-8-1-14-5-5-9 0z"/></g>
    <g id="armR"><path class="line" fill="var(--axo)" d="M5 0q5 11 4 16-3 5-8 4t-6-6q0-8 1-14 5-5 9 0z"/></g>
  </g>`,
  stages: [gills(0.5), gills(0.7), gills(0.9), gills(1) + '<path class="line" fill="var(--leaf)" d="M50 80q0-12 25-12t25 12z"/>' + `<g transform="translate(86 66) scale(1.5)">${bloom(0, 0)}</g>`],
  sizes: [0.75, 0.88, 1, 1],
  crown: 108,
  legs: ['56 168', '94 168'],
  arms: ['45 148', '105 148'],
  eyes: [[46, 106], [104, 106]],
  eye: EYE,
  mouth: 119,
};

const aerial = (x: number, tilt: number, c: string) => `<g transform="translate(${x} 74) rotate(${tilt})"><path class="line" fill="none" d="M0 0v-20" style="stroke-width:4"/><circle class="line" cy="-24" r="6" fill="${c}"/></g>`;

const robot: Art = {
  svg: `
  <g id="legL"><path class="line" fill="var(--tin-dark)" d="M54 166h10v10h4v8H46q0-8 8-8z"/></g>
  <g id="legR"><path class="line" fill="var(--tin-dark)" d="M96 166H86v10h-4v8h22q0-8-8-8z"/></g>
  <g id="plant" class="grab"></g>
  <g class="grab core">
    <rect class="line" x="66" y="116" width="18" height="12" fill="var(--tin-dark)"/>
    <rect class="line" x="45" y="124" width="60" height="46" rx="9" fill="var(--tin)"/>
    <rect class="line" x="57" y="134" width="36" height="22" rx="4" fill="var(--plate)"/>
    <path fill="none" stroke="#d65f4c" stroke-width="2.6" stroke-linecap="round" d="M75 152l7-10"/><path fill="none" stroke="var(--tin-dark)" stroke-width="2.4" d="M63 152a12 12 0 0 1 24 0"/>
    <circle cx="51" cy="130" r="2" fill="var(--tin-dark)"/><circle cx="99" cy="130" r="2" fill="var(--tin-dark)"/><circle cx="51" cy="164" r="2" fill="var(--tin-dark)"/><circle cx="99" cy="164" r="2" fill="var(--tin-dark)"/>
    ${both('<rect class="line" x="30" y="86" width="9" height="20" rx="3" fill="#e08a4f"/>')}
    <rect class="line" x="37" y="72" width="76" height="48" rx="12" fill="var(--tin)"/>
    <rect class="line" x="45" y="79" width="60" height="36" rx="8" fill="var(--plate)"/>
    <ellipse id="blushL" cx="53" cy="106" rx="5.4" ry="3.3" fill="#f2836b"/><ellipse id="blushR" cx="97" cy="106" rx="5.4" ry="3.3" fill="#f2836b"/>
    <g id="armL"><path class="line" fill="none" d="M0 0q-5 10-1 18" style="stroke-width:6"/><path class="line" fill="var(--tin-dark)" d="M-9 18h16l1 9h-5l-1-4h-5l-1 4h-5z"/></g>
    <g id="armR"><path class="line" fill="none" d="M0 0q5 10 1 18" style="stroke-width:6"/><path class="line" fill="var(--tin-dark)" d="M9 18H-7l-1 9h5l1-4h5l1 4h5z"/></g>
  </g>`,
  stages: [
    aerial(75, 0, '#d65f4c'),
    aerial(60, -16, '#ffd45e') + aerial(90, 16, '#d65f4c'),
    '<path class="line" fill="none" d="M75 74V52" style="stroke-width:4"/><path class="line" fill="#e08a4f" d="M75 50q-34-13-38 0 4 13 38 0 34-13 38 0-4 13-38 0z"/><circle class="line" cx="75" cy="50" r="5" fill="#ffd45e"/>',
    aerial(52, -20, '#7ccf7a') + aerial(98, 20, '#7ccf7a') + '<path class="line" fill="none" d="M75 74V46" style="stroke-width:4"/><path class="line" fill="#ffd45e" d="M75 28l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z"/>',
  ],
  sizes: [0.78, 0.9, 1, 1],
  crown: 74,
  legs: ['59 168', '91 168'],
  arms: ['43 136', '107 136'],
  eyes: [[62, 96], [88, 96]],
  eye: EYE,
  mouth: 107,
};

export const line = (fill: string, d: string) => `<path class="line" fill="${fill}" d="${d}"/>`;
export const tail = (color: string, d: string, w = 9) => `<path fill="none" stroke="var(--ink)" stroke-width="${w + 4.8}" stroke-linecap="round" d="${d}"/><path fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" d="${d}"/>`;

interface Coat { fur: string; dark: string; belly: string; head: string; face: string; back?: string; earsInFront?: boolean; blush?: [number, number];
  /** Markings, cut to the shape they lie on. `paws` colours the feet and the ends of the arms. */
  headMarks?: string; bodyMarks?: string; armMarks?: string; paws?: string }

const marked = (id: string, fill: string, d: string, marks = '') => line(fill, d) + (marks && `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${marks}</g><path class="line" fill="none" d="${d}"/>`);
const BODY = 'M75 114c24 0 34 16 34 37 0 18-12 25-34 25s-34-7-34-25c0-21 10-37 34-37z';
const ARM_L = 'M-6 0q-4 11-2 17 2 5 8 5t7-6q1-8-1-16-6-6-12 0z', ARM_R = 'M6 0q4 11 2 17-2 5-8 5t-7-6q-1-8 1-16 6-6 12 0z';

/** The shape most furry pets share: round body, big head, stubby paws. */
function critter(c: Coat): string {
  const plant = '<g id="plant" class="grab"></g>';
  const [bx, by] = c.blush ?? [46, 120];
  return `
  <g class="grab">${c.back ?? ''}</g>
  <g id="legL">${line(c.paws ?? c.dark, 'M52 164v12q-9 1-9 8h23v-18z')}</g>
  <g id="legR">${line(c.paws ?? c.dark, 'M98 164v12q9 1 9 8H84v-18z')}</g>
  <g class="grab">${marked('bodyClip', c.fur, BODY, c.bodyMarks)}<path fill="${c.belly}" d="M75 140c14 0 20 8 20 17s-7 15-20 15-20-6-20-15 6-17 20-17z"/></g>
  ${c.earsInFront ? '' : plant}
  <g class="grab core">${marked('headClip', c.fur, c.head, c.headMarks)}${c.face}
    <ellipse id="blushL" cx="${bx}" cy="${by}" rx="5.4" ry="3.3" fill="#f2836b"/><ellipse id="blushR" cx="${150 - bx}" cy="${by}" rx="5.4" ry="3.3" fill="#f2836b"/>
  </g>
  ${c.earsInFront ? plant : ''}
  <g id="body" class="grab"></g>
  <g class="grab">
    <g id="armL">${marked('armLClip', c.fur, ARM_L, c.armMarks)}</g>
    <g id="armR">${marked('armRClip', c.fur, ARM_R, c.armMarks)}</g>
  </g>`;
}

const same = (s: string) => [s, s, s, s];
const FLOWERS = `<path fill="none" stroke="var(--leaf)" stroke-width="5" stroke-linecap="round" d="M50 80q25-14 50 0"/>${bloom(54, 78)}${bloom(68, 73)}${bloom(82, 73)}${bloom(96, 78)}`;
const PAWS = { legs: ['54 166', '96 166'] as [string, string], arms: ['45 146', '105 146'] as [string, string] };
const ROUND_HEAD = 'M75 72c28 0 42 15 42 35s-16 30-42 30-42-10-42-30 14-35 42-35z';

/** A dilute tortoiseshell: blue-grey, with cream brindled through it. */
export const CREAM = '#e9cba4', SMOKE = '#707d90';
const brindle = (d: string, c = CREAM) => `<path fill="${c}" d="${d}"/>`;

const cat: Art = {
  svg: critter({
    fur: '#919eb0', dark: '#7c899b', belly: '#b9bfca', head: ROUND_HEAD,
    back: tail('#919eb0', 'M104 164q34 0 28-34-2-12 8-16') + `<path fill="none" stroke="${CREAM}" stroke-width="9" stroke-linecap="butt" d="M129 152q4-9 3-20"/><path fill="none" stroke="${CREAM}" stroke-width="9" stroke-linecap="round" d="M135.5 117q2-2 4.5-3"/>`,
    headMarks: brindle('M75 70C92 68 112 78 116 98 108 94 106 102 100 98 102 110 92 106 90 98 84 104 80 96 82 90 76 92 74 82 75 70Z') + brindle('M34 106q9-3 13 5 8 2 5 10 4 9-6 12-9-6-12-14z') + brindle('M104 116q8-2 12 4l-8 14q-10-2-9-9-2-5 5-9z') + brindle('M50 78q7 1 6 8 5 5-2 8-8-2-9-8z') + brindle('M60 72q8 1 8 9-5 4-8-1z', SMOKE) + brindle('M100 84q8 2 9 9-6 3-9-3z', SMOKE),
    bodyMarks: brindle('M96 118q16 10 14 30-6-5-10 1-5-8-1-14-7-8-3-17z') + brindle('M38 148q10-1 11 8 8 6 2 14-12-2-14-12z') + brindle('M92 166q8-4 14 0l-6 10q-10-1-8-10z', SMOKE),
    armMarks: brindle('M-9 12q6-3 9 1 5-3 9 1v10H-9z'),
    face: `<path fill="#dfe3ea" d="M75 112c6-3 18 0 18 9s-9 13-18 13-18-4-18-13 12-12 18-9z"/><path fill="#f3dcbd" d="M75 112c6-3 18 0 18 9s-9 13-18 13q-3-4 0-9-3-6 0-13z"/><path fill="#d88a94" d="M70 113h10l-5 6z"/>${both('<path fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" d="M48 119l-22-4M48 124l-22 3"/>')}`,
  }),
  stages: same(line('#919eb0', 'M36 104L33 60q18 4 30 18z') + `<path fill="${CREAM}" d="M34.5 62q8 2 14 6l-12 12z"/>` + line(CREAM, 'M114 104l3-44q-18 4-30 18z') + '<path fill="#919eb0" d="M100 68q8-5 15-6l-1.5 14z"/>' + both('<path fill="#e8b1a8" d="M41 86l-2-16q8 3 13 8z"/>')),
  bodies: ['', '', line('#5a8fd6', 'M92 78l-14-9v18zM92 78l14-9v18z') + '<circle class="line" cx="92" cy="78" r="4" fill="#ffd45e"/>', line('#ffd45e', 'M54 78l-3-20 12 8 12-14 12 14 12-8-3 20q-21-7-42 0z')],
  sizes: [0.74, 0.87, 1, 1], crown: 100, ...PAWS,
  eyes: [[57, 102], [93, 102]],
  eye: EYE, mouth: 123,
};

// A red border collie: red-brown and white, with a blaze, a ruff, socks and a white-tipped plume.
export const RED = '#b05a2c', WHITE = '#fffaf0';

const dog: Art = {
  svg: critter({
    fur: RED, dark: '#8a431e', belly: WHITE, head: ROUND_HEAD, earsInFront: true, paws: WHITE, blush: [42, 120],
    back: line(RED, 'M100 168q22 4 27-14 1-12-5-22 18 4 20 20 1 24-24 28-12 1-18-4z') + line(WHITE, 'M141 146q-3-10-19-14 3 5 4 10 2 5 7 3 2 5 8 1z'),
    headMarks: `<path fill="${WHITE}" d="M75 66c6 0 7 14 7 24 1 12 6 18 15 22 10 5 8 16 3 24H50c-5-8-7-19 3-24 9-4 14-10 15-22 0-10 1-24 7-24z"/>`,
    bodyMarks: `<path fill="${WHITE}" d="M42 112h66q4 12-3 17l-3-2-2 10-6-3-3 12-7-4-9 10-9-10-7 4-3-12-6 3-2-10-3 2q-7-5-3-17z"/>`,
    armMarks: `<path fill="${WHITE}" d="M-12 13l4-2 4 3 4-3 4 3 4-3 4 2v14h-24z"/>`,
    face: '<path class="line" fill="var(--face)" d="M67 111q8-4 16 0-1 8-8 8t-8-8z"/><path stroke="var(--face)" stroke-width="2.2" d="M75 118v7"/>',
  }),
  // Pricked, with the tips tipped over.
  stages: same(both(line(RED, 'M40 94Q30 72 36 58q6-6 14 2 10 8 13 18z') + line('#8a431e', 'M36 58q-13 2-17 20-1 8 5 6 11-6 20-20-2-7-8-6z'))),
  bodies: ['', '', line('#4f86c9', 'M47 79q0-18 28-18t28 18z') + line('#4f86c9', 'M47 79h44q20 0 24 7-38-3-68-7z'), FLOWERS],
  sizes: [0.74, 0.87, 1, 1], crown: 84, ...PAWS,
  eyes: [[56, 102], [94, 102]],
  eye: EYE, mouth: 126,
};

const bird: Art = {
  svg: `
  <g class="grab">${line('#2f7fb5', 'M66 160l-8 26 12-5 5 6 5-6 12 5-8-26z')}</g>
  <g id="legL">${line('#f0a04b', 'M60 166v10q-8 2-9 8h17v-18z')}</g>
  <g id="legR">${line('#f0a04b', 'M90 166v10q8 2 9 8H82v-18z')}</g>
  <g id="plant" class="grab"></g>
  <g class="grab core">
    ${line('#58b4e0', 'M75 74c24 0 35 18 35 36 5 14 6 26 3 36-5 18-19 26-38 26s-33-8-38-26c-3-10-2-22 3-36 0-18 11-36 35-36z')}
    <path fill="#fff3b0" d="M75 78c19 0 30 13 30 28 0 14-12 22-30 22s-30-8-30-22c0-15 11-28 30-28z"/>
    <path fill="#b9e3f5" d="M75 136c14 0 22 6 22 16s-9 16-22 16-22-6-22-16 8-16 22-16z"/>
    <path fill="none" stroke="#2f7fb5" stroke-width="2.4" stroke-linecap="round" d="M60 80q2 4 0 8M68 76q2 4 0 8M82 76q-2 4 0 8M90 80q-2 4 0 8"/>
    <ellipse id="blushL" cx="54" cy="116" rx="5.4" ry="3.3" fill="#8f7fe0"/><ellipse id="blushR" cx="96" cy="116" rx="5.4" ry="3.3" fill="#8f7fe0"/>
    <g transform="translate(0 5)"><path id="gape" fill="#7b2d35" d=""/><g id="beak">${line('#dd8a2c', 'M68 109h14q0 8-7 11-7-3-7-11z')}</g>
    ${line('#f5a742', 'M64 107q11-10 22 0 0 5-5 6-3 6-6 8-3-2-6-8-5-1-5-6z')}</g>
  </g>
  <g id="body" class="grab"></g>
  <g class="grab">
    <g id="armL">${line('#2f7fb5', 'M4-8q-18 8-18 34 4 10 10 6 2 4 6-1 8-12 2-39z')}</g>
    <g id="armR">${line('#2f7fb5', 'M-4-8q18 8 18 34-4 10-10 6-2 4-6-1-8-12-2-39z')}</g>
  </g>`,
  stages: [
    '<path class="line" fill="none" d="M75 78q-2-8-7-10M75 78q0-9 3-12" style="stroke-width:3"/>',
    line('#58b4e0', 'M68 80q-4-12 2-18 3 5 5 8 4-6 8-7 2 8-2 17z'),
    line('#ffd45e', 'M66 80q-10-16-2-27 5 4 8 12 2-12 10-18 6 10 2 33z'),
    line('#ffd45e', 'M64 80q-16-16-8-31 8 5 12 15 0-16 9-24 8 9 6 24 6-9 14-11 4 14-13 27z'),
  ],
  bodies: same(''),
  sizes: [0.72, 0.86, 1, 1], crown: 80, legs: ['60 168', '90 168'], arms: ['42 128', '108 128'],
  eyes: [[57, 100], [93, 100]], eye: EYE, mouth: 112.5, beak: true,
};

const hamster: Art = {
  svg: critter({
    fur: '#efb56c', dark: '#f5b9ae', belly: '#fff6e6', back: '', blush: [40, 112],
    head: 'M75 76c22 0 34 10 38 25 13 9 12 37-14 38H51c-26-1-27-29-14-38 4-15 16-25 38-25z',
    face: '<path fill="#fff6e6" d="M75 108q8 0 12 6 18-4 20 8 0 13-15 14H58q-15-1-15-14 2-12 20-8 4-6 12-6z"/><path fill="#c9863f" d="M69 78q6 14 6 22 0-8 6-22z"/><path fill="#e8798a" d="M71 112h8l-4 5z"/><path fill="#fff" stroke="var(--ink)" stroke-width="1.6" d="M71.5 126h7v6h-7zM75 126v6"/>',
  }),
  stages: same(both('<circle class="line" cx="44" cy="82" r="13" fill="#efb56c"/><circle cx="44" cy="82" r="7" fill="#f5b9ae"/>')),
  bodies: ['', '', '<g transform="translate(75 68) rotate(14)"><path class="line" fill="#4a4550" d="M0-14Q11 0 0 14-11 0 0-14Z"/><path stroke="#e9e2d2" stroke-width="2" d="M0-8V8"/></g>', `<g transform="translate(75 66)">${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => `<path class="line" fill="#ffd045" d="M0-9Q8-17 0-25-8-17 0-9Z" transform="rotate(${d})"/>`).join('')}<circle class="line" r="10" fill="#8a5a33"/></g>`],
  sizes: [0.6, 0.72, 0.84, 0.9], crown: 90, ...PAWS,
  eyes: [[56, 101], [94, 101]], eye: EYE, mouth: 122,
};

const rabbit: Art = {
  svg: critter({
    fur: '#e9e2dd', dark: '#d2c7c1', belly: '#fffdfa', head: 'M75 78c25 0 39 13 39 32s-14 28-39 28-39-9-39-28 14-32 39-32z', back: '<circle class="line" cx="112" cy="160" r="13" fill="#fffdfa"/>',
    face: `<path fill="#fffdfa" d="M75 114c6-3 17 0 17 9s-8 12-17 12-17-3-17-12 11-12 17-9z"/><path fill="#e8798a" d="M70 114h10l-5 6z"/><path fill="#fff" stroke="var(--ink)" stroke-width="1.6" d="M71.5 129h7v5h-7zM75 129v5"/>${both('<path fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round" d="M50 122l-18-3M50 126l-18 4"/>')}`,
  }),
  stages: [0.6, 0.8, 1, 1].map((s) => `<g transform="translate(75 88) scale(1 ${s}) translate(-75 -88)">${both(line('#e9e2dd', 'M50 92Q34 44 45 18q20 2 24 66z') + '<path fill="#f3bfc0" d="M54 82Q43 50 48 30q10 8 13 50z"/>')}</g>`),
  bodies: ['', '', `<g transform="translate(96 84) scale(1.5)">${bloom(0, 0)}</g>`, FLOWERS],
  sizes: [0.72, 0.86, 1, 1], crown: 90, ...PAWS,
  eyes: [[55, 106], [95, 106]], eye: EYE, mouth: 125,
};

const SCUTES = '<path fill="none" stroke="#5f5429" stroke-width="3" stroke-linejoin="round" d="M75 92l-22 12v22M75 92l22 12v22M53 104l-18 4M97 104l18 4M75 92V80M30 138l23-12M120 138l-23-12"/>';

const turtle: Art = {
  svg: `
  <g class="grab">${line('#978645', 'M75 78c38 0 55 30 55 62 0 20-10 30-55 30s-55-10-55-30c0-32 17-62 55-62z')}${SCUTES}</g>
  <g id="plant" class="grab"></g>
  <g id="legL">${line('#79ab59', 'M50 162v14q-11 1-11 8h26v-18z')}</g>
  <g id="legR">${line('#79ab59', 'M100 162v14q11 1 11 8H85v-18z')}</g>
  <g class="grab">${line('#e6d596', 'M75 130c22 0 30 8 30 22s-9 22-30 22-30-8-30-22 8-22 30-22z')}<path fill="none" stroke="#b9a660" stroke-width="2.4" d="M75 138v34M48 152h54"/></g>
  <g class="grab core">
    ${line('#93c46f', 'M75 86c22 0 33 12 33 28s-13 26-33 26-33-10-33-26 11-28 33-28z')}
    <path fill="none" stroke="#b9dd9a" stroke-width="4" stroke-linecap="round" d="M55 98q5-6 12-6"/>
    <circle cx="72" cy="119" r="1.4" fill="var(--face)"/><circle cx="78" cy="119" r="1.4" fill="var(--face)"/>
    <ellipse id="blushL" cx="52" cy="123" rx="5.4" ry="3.3" fill="#f2836b"/><ellipse id="blushR" cx="98" cy="123" rx="5.4" ry="3.3" fill="#f2836b"/>
  </g>
  <g class="grab">
    <g id="armL">${line('#79ab59', 'M4-5q-16 6-18 22 2 8 10 5 10-6 12-20z')}</g>
    <g id="armR">${line('#79ab59', 'M-4-5q16 6 18 22-2 8-10 5-10-6-12-20z')}</g>
  </g>`,
  stages: ['', leaf(75, 82, 20, 0.6), leaf(72, 82, -30, 0.8) + leaf(78, 82, 30, 0.8) + `<g transform="translate(75 76) scale(1.4)">${bloom(0, 0)}</g>`, `<path class="line" fill="#7fb35c" d="M40 92q4-20 35-20t35 20q-9 2-13-2-8 6-14 1-8 6-15 0-8 5-14-1-6 5-14 2z"/>` + leaf(66, 74, -24, 0.7) + leaf(84, 74, 24, 0.7) + `<g transform="translate(75 70) scale(1.5)">${bloom(0, 0)}</g>`],
  sizes: [0.64, 0.8, 0.95, 1], crown: 82, legs: ['52 166', '98 166'], arms: ['42 146', '108 146'],
  eyes: [[62, 108], [88, 108]], eye: EYE, mouth: 127,
};

export const ART: Record<CharacterId, Art> = { sprig, capybara, dragon, axolotl, robot, cat, dog, bird, hamster, rabbit, turtle };
