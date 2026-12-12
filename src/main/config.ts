import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { isCharacter, type CharacterId } from '../shared/characters.ts';
import type { Engine } from './models.ts';

export interface ScriptFilter { keyword: string; title?: string; command: string[]; run?: 'open' | 'copy' | 'say' | string[] }

export interface Config {
  character: CharacterId;
  /** Tried in order; the first one nobody else holds wins. */
  hotkeys: string[];
  port: number;
  wander: boolean;
  /** Show an icon in the menu bar. */
  menuBar: boolean;
  /** Read the pet's words aloud. */
  voice: boolean;
  /** Use the natural voices, if they are installed. */
  naturalVoices: boolean;
  /** Your own choice of voice by character: a natural one with speed and pitch, or a macOS one with words per minute. */
  voices: Partial<Record<CharacterId, { name: string; rate?: number; speed?: number; pitch?: number }>>;
  /** Let the pet use the microphone, when you press its button or the hotkey. */
  listen: boolean;
  listenHotkey: string;
  whisper: { command: string; model: string };
  /** Whether a neglected dragon may outgrow its window. */
  rampage: boolean;
  /** What happens when an agent asks to open or run something. */
  agentRun: 'ask' | 'allow' | 'deny';
  /** Answers chat when no agent is listening. Gets the conversation on stdin, replies on stdout. */
  brain: { command: string[]; timeoutSeconds: number } | null;
  searches: Record<string, { name: string; url: string }>;
  fallbackSearch: string;
  scriptFilters: ScriptFilter[];
  /** Use the workflows, web searches and snippets installed in Alfred. */
  alfred: boolean;
  /** React to Claude Code sessions, if their hooks are installed. */
  claude: boolean;
  theme: 'system' | 'light' | 'dark';
  /** Who answers chat when no agent is connected: null follows MODEL_ENGINE, else Claude Code. A `brain` wins over both. */
  modelEngine: Engine | 'off' | null;
  /** Null follows MODEL_NAME, else the engine's usual model. */
  modelName: string | null;
}

export const DEFAULTS: Config = {
  character: 'sprig',
  hotkeys: ['Alt+Space', 'Control+Alt+Space'],
  port: 4747,
  wander: true,
  menuBar: true,
  voice: false,
  naturalVoices: true,
  voices: {},
  listen: false,
  listenHotkey: 'Alt+Shift+Space',
  whisper: { command: 'whisper-cli', model: 'models/ggml-small.en.bin' },
  rampage: true,
  agentRun: 'ask',
  brain: null,
  searches: {
    g: { name: 'Google', url: 'https://www.google.com/search?q={q}' },
    ddg: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q={q}' },
    wiki: { name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search={q}' },
    gh: { name: 'GitHub', url: 'https://github.com/search?q={q}' },
    yt: { name: 'YouTube', url: 'https://www.youtube.com/results?search_query={q}' },
    maps: { name: 'Maps', url: 'https://www.google.com/maps/search/{q}' },
  },
  fallbackSearch: 'ddg',
  scriptFilters: [],
  alfred: true,
  claude: true,
  theme: 'system',
  modelEngine: null,
  modelName: null,
};

/** `DEMO=1` runs Deskpet with no models at all: chat gets the fake engine, and no brain, voices or listening. */
export const DEMO = process.env.DEMO === '1';
const demo = (c: Config): Config => (DEMO ? { ...c, brain: null, voice: false, naturalVoices: false, listen: false } : c);

export function homeDir(): string {
  if (process.env.DESKPET_HOME) return process.env.DESKPET_HOME;
  if (process.platform === 'darwin') return join(homedir(), 'Library/Application Support/deskpet');
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'deskpet');
}

export function oldHomeDir(): string { return join(dirname(homeDir()), 'sprig'); }

/** Deskpet used to be called Sprig. The first run brings the old pets along and leaves the originals be. */
export function adopt(from: string, to: string): void {
  if (existsSync(join(to, 'config.json')) || !existsSync(join(from, 'config.json'))) return;
  mkdirSync(to, { recursive: true, mode: 0o700 });
  // config.json goes last, so an interrupted copy starts over.
  const mine = readdirSync(from).filter((f) => /^(life(-\w+)?|usage|place)\.json$|^token$/.test(f));
  for (const f of [...mine, 'config.json']) copyFileSync(join(from, f), join(to, f));
}

export class Store {
  dir: string;
  constructor(dir: string) {
    this.dir = dir;
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  path(name: string) { return join(this.dir, name); }
  read<T>(name: string): T | null {
    try { return JSON.parse(readFileSync(this.path(name), 'utf8')) as T; } catch { return null; }
  }
  write(name: string, data: unknown): void {
    const tmp = this.path(`${name}.tmp`);
    writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
    renameSync(tmp, this.path(name));
  }
  /** A missing file gets the defaults written out; a broken one is reported and left alone. */
  loadConfig(): { config: Config; error?: string } {
    const path = this.path('config.json');
    if (!existsSync(path)) { this.write('config.json', DEFAULTS); return { config: demo({ ...DEFAULTS }) }; }
    try {
      const user = JSON.parse(readFileSync(path, 'utf8')) as Partial<Config>;
      // The ghost is only on the author's machine; anyone else who picked it gets Rivet.
      if (user.character === 'ghost' && !isCharacter('ghost')) user.character = 'robot';
      if (user.character !== undefined && !isCharacter(user.character)) throw new Error(`there is no character called ${user.character}`);
      // Sound has to be turned on on purpose; nothing but a plain true counts.
      return { config: demo({ ...DEFAULTS, ...user, voice: user.voice === true, listen: user.listen === true }) };
    } catch (e) { return { config: { ...DEFAULTS }, error: (e as Error).message }; }
  }
  token(): string {
    const path = this.path('token');
    if (existsSync(path)) {
      chmodSync(path, 0o600);
      const t = readFileSync(path, 'utf8').trim();
      if (t) return t;
    }
    const t = randomBytes(24).toString('base64url');
    writeFileSync(path, t + '\n', { mode: 0o600 });
    return t;
  }
}
