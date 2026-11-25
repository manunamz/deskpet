import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isCharacter, type CharacterId } from '../shared/characters.ts';

export interface ScriptFilter { keyword: string; title?: string; command: string[]; run?: 'open' | 'copy' | 'say' | string[] }

export interface Config {
  character: CharacterId;
  /** Tried in order; the first one nobody else holds wins. */
  hotkeys: string[];
  port: number;
  wander: boolean;
  voice: boolean;
  /** Whether a neglected dragon may outgrow its window. */
  rampage: boolean;
  /** What happens when an agent asks to open or run something. */
  agentRun: 'ask' | 'allow' | 'deny';
  /** Answers chat when no agent is listening. Gets the conversation on stdin, replies on stdout. */
  brain: { command: string[]; timeoutSeconds: number } | null;
  searches: Record<string, { name: string; url: string }>;
  fallbackSearch: string;
  scriptFilters: ScriptFilter[];
}

export const DEFAULTS: Config = {
  character: 'sprig',
  hotkeys: ['Alt+Space', 'Control+Alt+Space'],
  port: 4747,
  wander: true,
  voice: false,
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
};

export function homeDir(): string {
  if (process.env.SPRIG_HOME) return process.env.SPRIG_HOME;
  if (process.platform === 'darwin') return join(homedir(), 'Library/Application Support/sprig');
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'sprig');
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
    if (!existsSync(path)) { this.write('config.json', DEFAULTS); return { config: { ...DEFAULTS } }; }
    try {
      const user = JSON.parse(readFileSync(path, 'utf8')) as Partial<Config>;
      if (user.character !== undefined && !isCharacter(user.character)) throw new Error(`there is no character called ${user.character}`);
      return { config: { ...DEFAULTS, ...user } };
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
