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
    <circle id="blushL" cx="45" cy="115" r="6" fill="#ffb27a"/><circle id="blushR" cx="105" cy="115" r="6" fill="#ffb27a"/>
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
  eye: '<ellipse rx="8" ry="9" fill="#ffe9a3"/><ellipse class="pupil" rx="3" ry="6.5" fill="var(--face)"/><circle class="pupil" cx="1.6" cy="-2.6" r="1.6" fill="#fff"/>',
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
    <circle id="blushL" cx="42" cy="119" r="6.5" fill="#e8557f"/><circle id="blushR" cx="108" cy="119" r="6.5" fill="#e8557f"/>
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
  eye: '<ellipse class="pupil" rx="5" ry="5.8" fill="var(--face)"/><circle class="pupil" cx="1.5" cy="-2" r="1.8" fill="#fff"/>',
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
    <circle id="blushL" cx="53" cy="106" r="4.5" fill="#f2836b"/><circle id="blushR" cx="97" cy="106" r="4.5" fill="#f2836b"/>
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
  eye: '<circle r="7.5" fill="#3f7f92"/><circle class="pupil" r="4" fill="var(--face)"/><circle class="pupil" cx="1.5" cy="-1.6" r="1.6" fill="#fff"/>',
  mouth: 107,
};

export const ART: Record<CharacterId, Art> = { sprig, capybara, dragon, axolotl, robot };
