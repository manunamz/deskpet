// Alfred's define and spell keywords, answered from the macOS dictionary and spell checker.
import { execFile } from 'node:child_process';

export interface Sense { pos: string; text: string }
export interface Entry { word: string; sound: string; senses: Sense[]; full: string }
export interface Lookup { entry: Entry | null; guesses: string[]; completions: string[] }

const JXA = `ObjC.import('CoreServices'); ObjC.import('AppKit');
function run(argv) {
  const s = $(argv[0]), all = $.NSMakeRange(0, s.length);
  const def = $.DCSCopyTextDefinition(null, s, $.CFRangeMake(0, s.length));
  const sc = $.NSSpellChecker.sharedSpellChecker;
  const words = (a) => a.js.map((x) => x.js);
  return JSON.stringify({
    def: def ? ObjC.castRefToObject(def).js : null,
    guesses: words(sc.guessesForWordRangeInStringLanguageInSpellDocumentWithTag(all, s, $(), 0)),
    completions: words(sc.completionsForPartialWordRangeInStringLanguageInSpellDocumentWithTag(all, s, $(), 0)),
  });
}`;

const POS = 'noun|verb|adjective|adverb|exclamation|pronoun|preposition|conjunction|determiner|abbreviation|prefix|suffix|combining form|contraction|symbol';
const AT_POS = new RegExp(`(?:^|(?<=[.!?)]\\s))(${POS})\\b`, 'g');

let running: AbortController | null = null;

/** Undefined means a newer keystroke won. */
export async function lookUp(word: string): Promise<Lookup | undefined> {
  running?.abort();
  const turn = running = new AbortController();
  await new Promise((r) => setTimeout(r, 120));
  if (turn.signal.aborted) return undefined;
  const out = await new Promise<string>((res) => {
    execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', JXA, word], { timeout: 5000, signal: turn.signal }, (_e, stdout) => res(stdout ?? ''));
  });
  if (turn.signal.aborted) return undefined;
  try {
    const { def, guesses, completions } = JSON.parse(out);
    return { entry: typeof def === 'string' ? parseEntry(def, word) : null, guesses: guesses ?? [], completions: completions ?? [] };
  } catch { return { entry: null, guesses: [], completions: [] }; }
}

/**
 * Reads the dictionary's plain text: `head | sound | part of speech, senses… ORIGIN …`.
 * Null when it is the entry for some other word, which the dictionary offers when it has no exact match.
 */
export function parseEntry(def: string, asked: string): Entry | null {
  const [head, sound, ...more] = def.split(' | ');
  if (!more.length) return null;
  // The head is the word, maybe a homograph number, then the word again in syllables.
  const word = head.replace(/\s+\d+(?=\s|$).*$/, '').replace(/\s+\S*·\S*$/, '').trim();
  if (word.toLowerCase() !== asked.trim().toLowerCase()) return null;
  // Inflections can hold more sounds, `(runs, running | ˈrəniNG |; past ran | ran |)`.
  const full = more.join(' | ').replace(/\s*ORIGIN\s.*$/s, '').trim();
  const body = full.replace(/\s*\|[^|]*\|\s*/g, ' ');
  const starts = [...body.matchAll(AT_POS)];
  const parts = starts.length ? starts.map((m, i) => ({ pos: m[1], text: body.slice(m.index + m[1].length, starts[i + 1]?.index) })) : [{ pos: '', text: body }];
  const senses = parts.map(({ pos, text }) => ({ pos, text: firstSense(text) })).filter((s) => s.text);
  return { word, sound: sound.trim(), senses, full: `${word} | ${sound.trim()} | ${body}` };
}

function firstSense(text: string): string {
  let t = text.trim();
  // Leading `(also …)`, `(plural …)`, sense number and `[with object]` notes.
  for (let was = ''; was !== t;) { was = t; t = t.replace(/^(\([^)]*\)|\[[^\]]*\]|\d+)\s*/, ''); }
  // Up to its example, the next sense, or the end of the sentence.
  return t.split(/:\s|\s•\s|\s\d+\s|\.\s/)[0].replace(/[.;,\s]+$/, '').trim();
}
