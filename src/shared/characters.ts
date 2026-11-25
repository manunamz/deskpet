// Who the pet is: words and names. How each one looks is in renderer/art.ts.
import type { CareAction, Mood } from '../main/life.ts';

export interface Character {
  name: string;
  species: string;
  glyph: string;
  /** Four, youngest first. */
  stages: readonly [string, string, string, string];
  care: Record<CareAction, { title: string; glyph: string; line: string }>;
  full: string;
  tired: string;
  complaints: Partial<Record<Mood, string>>;
  persona: string;
  behind: string;
  disconnected: string;
}

export const CHARACTERS = {
  sprig: {
    name: 'Sprig', species: 'potted tree', glyph: '🌱',
    stages: ['sprout', 'sapling', 'young tree', 'bonsai'],
    care: {
      water: { title: 'Water Sprig', glyph: '💧', line: 'Ahh. Straight to the roots.' },
      sun: { title: 'Give Sprig some sun', glyph: '☀️', line: 'Mmm, photosynthesis.' },
      pet: { title: 'Pet Sprig', glyph: '💚', line: '' },
      play: { title: 'Play with Sprig', glyph: '🎵', line: 'Again! Again!' },
    },
    full: 'My roots are swimming already!',
    tired: 'Too droopy to play. A little sun first?',
    complaints: { thirsty: 'My soil is getting crumbly…', tired: 'Is there any sun around here?', lonely: 'Psst. Over here.', wilting: 'I could use some looking after.' },
    persona: 'a small potted tree. You are warm, curious and brief',
    behind: 'Talk to whoever is behind the leaves',
    disconnected: 'I only have roots up here',
  },
  capybara: {
    name: 'Yuzu', species: 'capybara', glyph: '🍊',
    stages: ['pup', 'yearling', 'grown capybara', 'hot spring sage'],
    care: {
      water: { title: 'Run Yuzu a bath', glyph: '🛁', line: 'Ahhh. Just right.' },
      sun: { title: 'Give Yuzu a sunny spot', glyph: '☀️', line: 'I live here now.' },
      pet: { title: 'Scratch Yuzu', glyph: '🤎', line: '' },
      play: { title: 'Play with Yuzu', glyph: '🎵', line: 'That was almost fast.' },
    },
    full: 'Any more soaking and I will prune.',
    tired: 'Too sleepy to play. A sunny spot first?',
    complaints: { thirsty: 'I have been dry for quite some time.', tired: 'Is anyone using that sunbeam?', lonely: 'There is room next to me.', wilting: 'Not to make a fuss, but I could use some looking after.' },
    persona: 'a capybara. You are unhurried, kind to everyone, and quietly funny; nothing rattles you',
    behind: 'Talk to whoever is under the fur',
    disconnected: 'it is very peaceful up here',
  },
} satisfies Record<string, Character>;

export type CharacterId = keyof typeof CHARACTERS;
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

export const isCharacter = (id: unknown): id is CharacterId => typeof id === 'string' && Object.hasOwn(CHARACTERS, id);
export const characterOf = (id: CharacterId): Character => CHARACTERS[id];
