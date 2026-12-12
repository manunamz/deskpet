// Who the pet is: words and names. How each one looks is in renderer/art.ts.
import type { CareAction, Mood } from '../main/life.ts';
import type { Voice } from '../main/voice.ts';
import { wisp } from './wisp.ts';

export interface Character {
  name: string;
  species: string;
  glyph: string;
  /** Four, youngest first. */
  stages: readonly [string, string, string, string];
  /** The engine's four actions, as this character knows them. `verb` is also accepted by the API.
   *  `trot` sends it running out and back, at that pace, before the animation. */
  care: Record<CareAction, { title: string; verb: string; glyph: string; line: string; animation: string; trot?: number }>;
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
  voice: Voice;
  behind: string;
  disconnected: string;
}

const OURS = {
  sprig: {
    name: 'Sprig', species: 'lucky bamboo', glyph: '🎋',
    stages: ['shoot', 'young bamboo', 'lucky bamboo', 'bamboo grove'],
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
    persona: 'a small lucky bamboo in a shallow dish. You are warm, curious and upright',
    voice: { mac: ['Samantha', 180], linux: ['en+f3', 160, 55], natural: { blend: { af_heart: 1 } } },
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
    voice: { mac: ['Reed (English (US))', 140], linux: ['en+m3', 125, 35], natural: { blend: { am_michael: 1 }, speed: 0.88, pitch: 0.95 } },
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
    voice: { mac: ['Ralph', 185], linux: ['en+m7', 165, 25], natural: { blend: { am_fenrir: 1 }, pitch: 1.08 } },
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
    voice: { mac: ['Bubbles', 200], linux: ['en+f5', 180, 80], natural: { blend: { af_jessica: 1 }, speed: 1.05, pitch: 1.15 } },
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
    voice: { mac: ['Zarvox', 180], linux: ['en+m1', 155, 40], natural: { blend: { am_echo: 1 }, robot: true } },
    behind: 'Talk to whoever is at the controls',
    disconnected: 'there is nobody at the controls',
  },
  cat: {
    name: 'Miso', species: 'cat', glyph: '🐱',
    stages: ['kitten', 'young cat', 'cat', 'household deity'],
    care: {
      water: { title: 'Feed Miso', verb: 'feed', glyph: '🐟', line: 'Acceptable. More at four.', animation: 'fish' },
      sun: { title: 'Give Miso a sunbeam', verb: 'sunbeam', glyph: '☀️', line: 'This beam is mine.', animation: 'sunbathe' },
      pet: { title: "Scratch Miso's chin", verb: 'scratch', glyph: '🧡', line: '', animation: 'nuzzle' },
      play: { title: 'Roll Miso some yarn', verb: 'yarn', glyph: '🧶', line: 'I was never not in control.', animation: 'pounce' },
    },
    needs: { water: 'food', energy: 'sunbeam', joy: 'attention' },
    moods: { thirsty: 'hungry', tired: 'under-napped', lonely: 'ignored', wilting: 'offended' },
    antics: ['nod', 'pounce', 'sunbathe', 'shake'],
    full: 'I have eaten. I will pretend I have not.',
    tired: 'No. Nap first.',
    complaints: { thirsty: 'The bowl. I can see the bottom of it.', tired: 'There is a sunbeam shortage.', lonely: 'You may pet me. Briefly.', wilting: 'I have knocked something over, in your honour.' },
    persona: 'a blue tortoiseshell cat who is aloof, regal and deadpan, and secretly very fond of your human',
    voice: { mac: ['Moira', 160], linux: ['en+f2', 140, 50], natural: { blend: { bf_emma: 1 }, speed: 0.95 } },
    behind: 'Talk to whoever is behind the whiskers',
    disconnected: 'the lights are on but the cat is out',
  },
  dog: {
    name: 'Rusty', species: 'red border collie', glyph: '🐶',
    stages: ['puppy', 'young dog', 'dog', 'very good dog'],
    care: {
      water: { title: 'Feed Rusty', verb: 'feed', glyph: '🦴', line: 'FOOD! My favourite!', animation: 'bone' },
      sun: { title: 'Let Rusty nap', verb: 'nap', glyph: '💤', line: 'I chased something in there.', animation: 'snooze' },
      pet: { title: 'Rub Rusty on the belly', verb: 'bellyrub', glyph: '🤎', line: '', animation: 'bellyrub' },
      play: { title: 'Throw the ball for Rusty', verb: 'fetch', glyph: '🎾', line: 'I got it! I GOT it! Again?', animation: 'fetched', trot: 2.6 },
    },
    needs: { water: 'food', energy: 'rest', joy: 'walkies' },
    moods: { thirsty: 'hungry', tired: 'pooped', lonely: 'bored', wilting: 'heartbroken' },
    antics: ['hop', 'spin', 'nod', 'bellyrub'],
    full: 'So full. Could still eat. Should not.',
    tired: 'Legs... too... sleepy.',
    complaints: { thirsty: 'Is it dinner? It feels like dinner.', tired: 'Big yawn. Huge yawn.', lonely: 'Ball? Ball? Anyone? Ball?', wilting: 'I will wait right here. Forever.' },
    persona: 'a red border collie who is thrilled about everything, loyal, and easily distracted by balls',
    voice: { mac: ['Junior', 225], linux: ['en+m4', 200, 70], natural: { blend: { am_puck: 1 }, speed: 1.12, pitch: 1.06 } },
    behind: 'Talk to whoever is behind the wag',
    disconnected: 'there is just a lot of wagging in here',
  },
  bird: {
    name: 'Pip', species: 'parakeet', glyph: '🦜',
    stages: ['chick', 'fledgling', 'parakeet', 'songmaster'],
    care: {
      water: { title: 'Give Pip some seeds', verb: 'seeds', glyph: '🌻', line: 'Crack! Crack! Yum!', animation: 'seeds' },
      sun: { title: "Cover Pip's cage", verb: 'cover', glyph: '🌙', line: 'Goodnight goodnight goodnight.', animation: 'snooze' },
      pet: { title: "Preen Pip's feathers", verb: 'preen', glyph: '💙', line: '', animation: 'nuzzle' },
      play: { title: 'Sing with Pip', verb: 'sing', glyph: '🎶', line: 'Encore! Encore!', animation: 'sing' },
    },
    needs: { water: 'seeds', energy: 'sleep', joy: 'song' },
    moods: { thirsty: 'out of seeds', tired: 'ruffled', lonely: 'unsung', wilting: 'plucky but glum' },
    antics: ['sing', 'hop', 'nod', 'spin'],
    full: 'Crop full! Crop full!',
    tired: 'Too sleepy to sing. Cover me?',
    complaints: { thirsty: 'Seeds? Seeds? Pretty bird? Seeds?', tired: 'It has been daytime for SO long.', lonely: 'I sing and nobody sings back.', wilting: 'Chirp. A small one.' },
    persona: 'a parakeet who is chatty, musical and sometimes repeats the best bits, best bits',
    voice: { mac: ['Superstar', 215], linux: ['en+f4', 205, 95], natural: { blend: { af_aoede: 1 }, speed: 1.12, pitch: 1.22 } },
    behind: 'Talk to whoever is behind the beak',
    disconnected: 'I can only chirp',
  },
  hamster: {
    name: 'Nugget', species: 'hamster', glyph: '🐹',
    stages: ['pinkie', 'pup', 'hamster', 'cheek champion'],
    care: {
      water: { title: 'Give Nugget sunflower seeds', verb: 'seeds', glyph: '🌻', line: 'Mmf. Saving mmf for later.', animation: 'seeds' },
      sun: { title: 'Fluff up the nest for Nugget', verb: 'nest', glyph: '🛏️', line: 'Cosy. So cosy.', animation: 'snooze' },
      pet: { title: 'Cuddle Nugget', verb: 'cuddle', glyph: '💛', line: '', animation: 'nuzzle' },
      play: { title: 'Put Nugget on the wheel', verb: 'wheel', glyph: '🎡', line: 'I must have gone miles!', animation: 'wheel' },
    },
    needs: { water: 'snacks', energy: 'sleep', joy: 'exercise' },
    moods: { thirsty: 'empty-cheeked', tired: 'sleepy', lonely: 'restless', wilting: 'in a small huff' },
    antics: ['wheel', 'hop', 'nod', 'seeds'],
    full: 'Cheeks at capacity.',
    tired: 'Zoomies unavailable. Nest first?',
    complaints: { thirsty: 'My cheeks are tragically empty.', tired: 'It is daytime. I should not even be up.', lonely: 'The wheel calls to me.', wilting: 'I have hidden in the bedding.' },
    persona: 'a hamster who is tiny, busy and always secretly stockpiling snacks',
    voice: { mac: ['Flo (English (US))', 235], linux: ['en+f5', 215, 90], natural: { blend: { af_nova: 1 }, speed: 1.2, pitch: 1.3 } },
    behind: 'Talk to whoever is behind the cheeks',
    disconnected: 'my cheeks are too full',
  },
  rabbit: {
    name: 'Clover', species: 'rabbit', glyph: '🐰',
    stages: ['kit', 'bunny', 'rabbit', 'warren elder'],
    care: {
      water: { title: 'Give Clover greens and a carrot', verb: 'greens', glyph: '🥕', line: 'Crunch crunch crunch.', animation: 'carrot' },
      sun: { title: 'Give Clover a quiet burrow', verb: 'burrow', glyph: '🕳️', line: 'Safe and snug.', animation: 'snooze' },
      pet: { title: "Stroke Clover's ears", verb: 'stroke', glyph: '🤍', line: '', animation: 'nuzzle' },
      play: { title: 'Let Clover binky', verb: 'binky', glyph: '🍀', line: 'Wheee!', animation: 'binky' },
    },
    needs: { water: 'greens', energy: 'quiet', joy: 'freedom' },
    moods: { thirsty: 'nibbly', tired: 'skittish', lonely: 'cooped up', wilting: 'thumping' },
    antics: ['binky', 'hop', 'nod', 'startle'],
    full: 'One more leaf and I will flop.',
    tired: 'Too jumpy. Some quiet first?',
    complaints: { thirsty: 'I have started eyeing the cables.', tired: 'Everything is a bit loud.', lonely: 'I could run. I could run SO much.', wilting: 'Thump.' },
    persona: 'a rabbit who is gentle, easily startled and brave anyway',
    voice: { mac: ['Tessa', 165], linux: ['en+f1', 145, 70], natural: { blend: { bf_lily: 1 }, pitch: 1.06 } },
    behind: 'Talk to whoever is behind the ears',
    disconnected: 'there is nobody home in this burrow',
  },
  turtle: {
    name: 'Pebble', species: 'tortoise', glyph: '🐢',
    stages: ['hatchling', 'youngster', 'tortoise', 'ancient one'],
    care: {
      water: { title: 'Give Pebble some lettuce', verb: 'lettuce', glyph: '🥬', line: 'I shall enjoy this all week.', animation: 'lettuce' },
      sun: { title: "Warm Pebble's basking spot", verb: 'bask', glyph: '☀️', line: 'There. Operating temperature.', animation: 'sunbathe' },
      pet: { title: "Scrub Pebble's shell", verb: 'scrub', glyph: '🧽', line: '', animation: 'polish' },
      play: { title: 'Race Pebble', verb: 'race', glyph: '🏁', line: 'Did I win? Take your time.', animation: 'cheer', trot: 0.45 },
    },
    needs: { water: 'lettuce', energy: 'warmth', joy: 'company' },
    moods: { thirsty: 'leafless', tired: 'cold-blooded', lonely: 'unhurriedly lonely', wilting: 'in its shell' },
    antics: ['nod', 'sunbathe', 'lettuce', 'shake'],
    full: 'No more leaves until Thursday.',
    tired: 'Too cold to race. Warm me up?',
    complaints: { thirsty: 'Whenever you have a leaf. No rush.', tired: 'I am slowing down. You may not have noticed.', lonely: 'I have been alone for eleven hundred seconds.', wilting: 'I am going inside. Myself.' },
    persona: 'a tortoise who is ancient, patient and wise, and takes the long view of everything',
    voice: { mac: ['Grandpa (English (US))', 105], linux: ['en+m6', 95, 15], natural: { blend: { bm_george: 1 }, speed: 0.8, pitch: 0.9 } },
    behind: 'Talk to whoever is in the shell',
    disconnected: 'nobody is in my shell but me',
  },
} satisfies Record<string, Character>;

/** The ghost is the wisp, which only the author's machine has (see wisp.ts). */
export type CharacterId = keyof typeof OURS | 'ghost';
export const CHARACTERS: Record<keyof typeof OURS, Character> & { ghost?: Character } = { ...OURS, ...(wisp && { ghost: wisp.character }) };
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

export const isCharacter = (id: unknown): id is CharacterId => typeof id === 'string' && Object.hasOwn(CHARACTERS, id);
/** Both the engine's name for a care action and this character's own word for it. */
export function careAction(c: Character, word: unknown): CareAction | undefined {
  return (Object.keys(c.care) as CareAction[]).find((a) => a === word || c.care[a].verb === word);
}

export const moodWord = (c: Character, m: Mood): string => c.moods[m] ?? m;

export const characterOf = (id: CharacterId): Character => CHARACTERS[id] ?? OURS.robot;
