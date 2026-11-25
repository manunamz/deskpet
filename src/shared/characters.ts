// Who the pet is: words and names. How each one looks is in renderer/art.ts.
import type { CareAction, Mood } from '../main/life.ts';

export interface Character {
  name: string;
  species: string;
  glyph: string;
  /** Four, youngest first. */
  stages: readonly [string, string, string, string];
  /** The engine's four actions, as this character knows them. `verb` is also accepted by the API. */
  care: Record<CareAction, { title: string; verb: string; glyph: string; line: string; animation: string }>;
  /** What the three needs are called, and any moods that go by another word. */
  needs: { water: string; energy: string; joy: string };
  moods: Partial<Record<Mood, string>>;
  antics: string[];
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
      water: { title: 'Water Sprig', verb: 'water', glyph: '💧', line: 'Ahh. Straight to the roots.', animation: 'drink' },
      sun: { title: 'Give Sprig some sun', verb: 'sun', glyph: '☀️', line: 'Mmm, photosynthesis.', animation: 'sunbathe' },
      pet: { title: 'Pet Sprig', verb: 'pet', glyph: '💚', line: '', animation: 'nuzzle' },
      play: { title: 'Play with Sprig', verb: 'play', glyph: '🎵', line: 'Again! Again!', animation: 'dance' },
    },
    needs: { water: 'water', energy: 'sun', joy: 'company' },
    moods: {},
    antics: ['hop', 'nod', 'spin', 'sunbathe'],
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
      water: { title: 'Run Yuzu a bath', verb: 'soak', glyph: '🛁', line: 'Ahhh. Just right.', animation: 'soak' },
      sun: { title: 'Give Yuzu some watermelon', verb: 'snack', glyph: '🍉', line: 'Crunchy. Thank you.', animation: 'munch' },
      pet: { title: 'Scratch Yuzu behind the ears', verb: 'scratch', glyph: '🤎', line: '', animation: 'nuzzle' },
      play: { title: 'Play balance with Yuzu', verb: 'balance', glyph: '🍊', line: 'Nothing fell. A good day.', animation: 'balance' },
    },
    needs: { water: 'bath', energy: 'energy', joy: 'company' },
    moods: { thirsty: 'in need of a bath', tired: 'peckish and sleepy', wilting: 'glum' },
    antics: ['nod', 'balance', 'nuzzle', 'munch'],
    full: 'Any more soaking and I will prune.',
    tired: 'Too sleepy to balance. A snack first?',
    complaints: { thirsty: 'I have been dry for quite some time.', tired: 'I believe I smelled watermelon.', lonely: 'There is room next to me.', wilting: 'Not to make a fuss, but I could use some looking after.' },
    persona: 'a capybara. You are unhurried, kind to everyone, and quietly funny; nothing rattles you',
    behind: 'Talk to whoever is under the fur',
    disconnected: 'it is very peaceful up here',
  },
} satisfies Record<string, Character>;

export type CharacterId = keyof typeof CHARACTERS;
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

export const isCharacter = (id: unknown): id is CharacterId => typeof id === 'string' && Object.hasOwn(CHARACTERS, id);
/** Both the engine's name for a care action and this character's own word for it. */
export function careAction(c: Character, word: unknown): CareAction | undefined {
  return (Object.keys(c.care) as CareAction[]).find((a) => a === word || c.care[a].verb === word);
}

export const moodWord = (c: Character, m: Mood): string => c.moods[m] ?? m;

export const characterOf = (id: CharacterId): Character => CHARACTERS[id];
