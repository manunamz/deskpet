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
  /** Set for a character that grows and rampages when neglected. */
  temper?: { rages: string[]; calmed: string; taunt: string };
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
      water: { title: 'Take Yuzu to the hot spring', verb: 'soak', glyph: '♨️', line: 'Ahhh. Just right.', animation: 'soak' },
      sun: { title: 'Give Yuzu some watermelon', verb: 'snack', glyph: '🍉', line: 'Crunchy. Thank you.', animation: 'munch' },
      pet: { title: 'Scratch Yuzu behind the ears', verb: 'scratch', glyph: '🤎', line: '', animation: 'nuzzle' },
      play: { title: 'Play balance with Yuzu', verb: 'balance', glyph: '🍊', line: 'Nothing fell. A good day.', animation: 'balance' },
    },
    needs: { water: 'hot spring', energy: 'energy', joy: 'company' },
    moods: { thirsty: 'in need of a soak', tired: 'peckish and sleepy', wilting: 'glum' },
    antics: ['nod', 'balance', 'nuzzle', 'munch'],
    full: 'Any more soaking and I will prune.',
    tired: 'Too sleepy to balance. A snack first?',
    complaints: { thirsty: 'I have been dry for quite some time.', tired: 'I believe I smelled watermelon.', lonely: 'There is room next to me.', wilting: 'Not to make a fuss, but I could use some looking after.' },
    persona: 'a capybara. You are unhurried, kind to everyone, and quietly funny; nothing rattles you',
    behind: 'Talk to whoever is under the fur',
    disconnected: 'it is very peaceful up here',
  },
  dragon: {
    name: 'Cinder', species: 'dragon', glyph: '🐉',
    stages: ['hatchling', 'whelp', 'drake', 'hearth dragon'],
    care: {
      water: { title: 'Feed Cinder hot coals', verb: 'coals', glyph: '🔥', line: 'Crunchy AND warm.', animation: 'coals' },
      sun: { title: 'Let Cinder bask', verb: 'bask', glyph: '☀️', line: 'Toasty. Good. Yes.', animation: 'sunbathe' },
      pet: { title: "Scratch Cinder's chin", verb: 'scratch', glyph: '❤️', line: '', animation: 'nuzzle' },
      play: { title: 'Give Cinder treasure', verb: 'treasure', glyph: '🪙', line: 'MINE. Thank you. Mine.', animation: 'hoard' },
    },
    needs: { water: 'coals', energy: 'warmth', joy: 'treasure' },
    moods: { thirsty: 'hungry for coals', tired: 'chilly', lonely: 'bored of its hoard', wilting: 'seething' },
    antics: ['hop', 'nod', 'hoard', 'spin'],
    temper: { rages: ['RAAAARGH!', 'I AM ENORMOUS AND NOBODY FED ME!', 'YOUR DOCK IS MY HOARD NOW!', 'FEEL THE STOMPING!'], calmed: 'Oh. Hello. Was I loud?', taunt: 'Taunt Cinder' },
    full: 'Stuffed. Smoke is coming out.',
    tired: 'Too cold to play. Warm me first?',
    complaints: { thirsty: 'My fire is getting low. That makes me… large.', tired: 'I feel a chill. And a growl.', lonely: 'A bored dragon is a growing dragon.', wilting: 'I am being VERY patient.' },
    persona: 'a tiny dragon who is proud, dramatic and affectionate, and who swells up and rampages when neglected',
    behind: 'Talk to whoever keeps the fire',
    disconnected: 'it is only smoke in here',
  },
  axolotl: {
    name: 'Ripple', species: 'axolotl', glyph: '🫧',
    stages: ['larva', 'wriggler', 'axolotl', 'lagoon elder'],
    care: {
      water: { title: "Freshen Ripple's water", verb: 'refresh', glyph: '💦', line: 'Oh, crisp!', animation: 'refresh' },
      sun: { title: 'Give Ripple a worm', verb: 'worm', glyph: '🪱', line: 'Slurp.', animation: 'slurp' },
      pet: { title: 'Boop Ripple', verb: 'boop', glyph: '💗', line: '', animation: 'nuzzle' },
      play: { title: 'Blow bubbles with Ripple', verb: 'bubbles', glyph: '🫧', line: 'Got one! It popped. Got one!', animation: 'bubbles' },
    },
    needs: { water: 'fresh water', energy: 'energy', joy: 'fun' },
    moods: { thirsty: 'murky', tired: 'peckish', wilting: 'droopy-gilled' },
    antics: ['bubbles', 'nod', 'spin', 'hop'],
    full: 'Any fresher and I will sparkle.',
    tired: 'Too wobbly. A worm first?',
    complaints: { thirsty: 'The water tastes a bit like yesterday.', tired: 'Wormless. Utterly wormless.', lonely: 'Blub? Anybody?', wilting: 'My gills are all droopy.' },
    persona: 'an axolotl who is bubbly, easily delighted and endlessly optimistic, since you can regrow nearly anything',
    behind: 'Talk to whoever is behind the gills',
    disconnected: 'it is all bubbles in here',
  },
  robot: {
    name: 'Rivet', species: 'tin robot', glyph: '🤖',
    stages: ['prototype', 'version 1', 'version 2', 'long-term support'],
    care: {
      water: { title: 'Oil Rivet', verb: 'oil', glyph: '🛢️', line: 'Squeak level: zero.', animation: 'oilup' },
      sun: { title: 'Charge Rivet', verb: 'charge', glyph: '⚡', line: 'Mmm. Electrons.', animation: 'charge' },
      pet: { title: 'Polish Rivet', verb: 'polish', glyph: '✨', line: '', animation: 'polish' },
      play: { title: 'Dance with Rivet', verb: 'dance', glyph: '🎵', line: 'Dance routine: complete.', animation: 'dance' },
    },
    needs: { water: 'oil', energy: 'battery', joy: 'shine' },
    moods: { thirsty: 'squeaky', tired: 'on low battery', lonely: 'dusty', wilting: 'rusting' },
    antics: ['nod', 'spin', 'work', 'hop'],
    full: 'Oil at capacity. I am dripping.',
    tired: 'Battery too low. Plug me in?',
    complaints: { thirsty: 'Squeak. Excuse me. Squeak.', tired: 'Please locate my charger.', lonely: 'Dust detected. On me.', wilting: 'I am flaking, and not the fun kind.' },
    persona: 'a tin wind-up robot who is earnest, literal and eager to help',
    behind: 'Talk to whoever is at the controls',
    disconnected: 'there is nobody at the controls',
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
