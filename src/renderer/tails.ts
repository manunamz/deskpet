// What is left showing of each character when it naps past the edge of the screen.
// Drawn for the right edge, which is at x = 96; the tail leaves it around y = 48.
import type { CharacterId } from '../shared/characters.ts';
import { wisp } from '../shared/wisp.ts';
import { blade, CREAM, line, RED, tail, WHITE } from './art.ts';

const FUR = '#a9754a';
const rump = (fill: string) => line(fill, 'M102 14c-26 0-38 14-38 34s12 34 38 34z');
const CAT = 'M100 50q-30 4-44-8t-34-2q-10 8-6 22';

export const TAILS = {
  sprig: tail('var(--cane)', 'M100 50q-30 2-54-6', 7) + blade(58, 46, -38, 0.75) + blade(60, 48, -142, 0.7) + blade(44, 43, -82, 0.9),
  capybara: rump(FUR) + line('#85583a', 'M66 42q-8 0-9 6 1 6 9 6z') + '<path fill="none" stroke="#c79468" stroke-width="3" stroke-linecap="round" d="M74 30q4-6 10-8"/>',
  dragon: line('var(--scale)', 'M100 36Q70 32 54 48 42 60 28 56L27 47 8 62 27 76 28 67Q48 70 62 58 78 46 100 62Z') + '<path fill="none" stroke="var(--scale-dark)" stroke-width="2.4" stroke-linecap="round" d="M88 42l-2 8M74 44l2 8M62 51l5 6"/>',
  axolotl: line('var(--axo-dark)', 'M100 30C80 22 60 24 46 30 30 36 16 46 8 58 22 60 32 66 44 70 62 76 82 74 100 66Z') + line('var(--axo)', 'M100 40C76 38 52 42 30 54 54 60 78 60 100 56Z'),
  robot: tail('var(--tin-dark)', 'M100 48q-24 14-34 2t-20-4', 5) + line('var(--tin)', 'M46 36H34q-8 2-8 10t8 10h12z') + '<path stroke="var(--ink)" stroke-width="5" stroke-linecap="round" d="M26 41H16M26 51H16"/>',
  cat: tail('#919eb0', CAT) + `<path fill="none" stroke="${CREAM}" stroke-width="9" d="M84 50q-9-1-17-4M46 38q-9-2-16 0"/><path fill="none" stroke="${CREAM}" stroke-width="9" stroke-linecap="round" d="M15.500 56l.5 6"/>`.replace('.500', '.5'),
  dog: line(RED, 'M100 38Q78 30 60 36 40 42 22 34 14 42 20 54 24 66 40 68 62 72 100 60Z') + line(WHITE, 'M34 37Q27 37 22 34 8 34 4 46q4 12 18 12 -2-2-2-4l8 2-2-6 8 0-4-5z'),
  bird: line('#2f7fb5', 'M100 40L34 44 14 54 36 56 100 58Z') + line('#58b4e0', 'M100 34L46 34 28 41 48 46 100 48Z') + line('#2f7fb5', 'M100 50L50 56 34 66 54 66 100 62Z') + '<path fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" d="M96 41H52M94 48L44 50M94 57L56 62"/>',
  hamster: rump('#efb56c') + line('#f5b9ae', 'M66 44q-12-2-15 4 4 5 15 5z'),
  rabbit: line('#e9e2dd', 'M102 20c-22 0-32 12-32 28s10 28 32 28z') + line('#fffdfa', 'M66 30q8-4 13 3 8 3 6 11 4 7-3 12 0 8-9 9-6 6-13 1-8 2-11-6-8-3-5-11-4-8 4-12 1-8 9-7 4-3 9 0z'),
  turtle: line('#978645', 'M102 12c-24 2-38 16-38 38 0 14 12 22 38 24z') + '<path fill="none" stroke="#5f5429" stroke-width="3" stroke-linejoin="round" d="M100 34l-18 8v18M82 42l-14-4M82 60l-10 8"/>' + line('#79ab59', 'M68 62Q54 60 40 72q18 6 32-2z'),
  ...(wisp && { ghost: wisp.tail }),
} as Record<CharacterId, string>;
