import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname } from 'node:path';
import type { Config, ScriptFilter } from '../config.ts';
import { CARE_ACTIONS, type CareAction } from '../life.ts';
import { calculate } from './calc.ts';
import { score } from './fuzzy.ts';
import { findApps, findFiles, listPath, type App } from './sources.ts';

export type Action =
  | { type: 'open'; path: string }
  | { type: 'reveal'; path: string }
  | { type: 'url'; url: string }
  | { type: 'shell'; command: string }
  | { type: 'system'; name: string }
  | { type: 'care'; care: CareAction }
  | { type: 'chat'; text: string }
  | { type: 'copy'; text: string }
  | { type: 'fill'; query: string }
  | { type: 'command'; id: string; arg: string }
  | { type: 'alfred'; query: string }
  | { type: 'script'; filter: number; arg: string }
  | { type: 'pet'; name: string };

export interface Result {
  id: string;
  title: string;
  subtitle: string;
  glyph: string;
  /** Path whose icon the bar should show instead of the glyph. */
  iconOf?: string;
  action: Action;
  /** What cmd/ctrl+enter does. */
  alt?: Action;
}

export interface AgentCommand { id: string; title: string; subtitle?: string; keyword?: string; glyph?: string; agent?: string }

export const SYSTEM: Record<string, { title: string; mac?: string[]; linux?: string[]; confirm?: boolean }> = {
  lock: { title: 'Lock Screen', mac: ['pmset', 'displaysleepnow'], linux: ['loginctl', 'lock-session'] },
  sleep: { title: 'Sleep', mac: ['pmset', 'sleepnow'], linux: ['systemctl', 'suspend'] },
  emptytrash: { title: 'Empty Trash', mac: ['osascript', '-e', 'tell application "Finder" to empty trash'], linux: ['gio', 'trash', '--empty'], confirm: true },
};

const PET: [string, string, string][] = [
  ['talk', 'Talk to Sprig', '💬'], ['status', 'How is Sprig?', '🌱'], ['home', 'Send Sprig home', '🏠'],
  ['wander', 'Toggle wandering', '👣'], ['voice', 'Toggle voice', '🔊'], ['settings', 'Edit Sprig settings', '⚙️'], ['quit', 'Quit Sprig', '👋'],
];
const CARE_TITLES: Record<CareAction, [string, string]> = {
  water: ['Water Sprig', '💧'], sun: ['Give Sprig some sun', '☀️'], pet: ['Pet Sprig', '💚'], play: ['Play with Sprig', '🎵'],
};
const ALFRED_APPS = ['/Applications/Alfred 5.app', '/Applications/Alfred 4.app', '/Applications/Alfred.app'];

export const hasAlfred = () => process.platform === 'darwin' && ALFRED_APPS.some((p) => existsSync(p));

interface Ranked extends Result { score: number }

export class Launcher {
  apps: App[] = [];
  commands = new Map<string, AgentCommand>();
  private issued = new Map<string, Result>();
  private refreshedAt = 0;
  private config: () => Config;
  private usage: Record<string, number>;

  constructor(config: () => Config, usage: Record<string, number>) {
    this.config = config;
    this.usage = usage;
  }

  async refresh(force = false): Promise<void> {
    if (!force && Date.now() - this.refreshedAt < 60_000) return;
    this.refreshedAt = Date.now();
    this.apps = await findApps();
  }

  get(id: string): Result | undefined { return this.issued.get(id); }

  used(id: string): void { this.usage[id] = (this.usage[id] ?? 0) + 1; }

  /** Script filters run programs as you type, so agents search without them. */
  async search(query: string, limit = 9, scripts = true): Promise<Result[]> {
    const out = (await this.find(query, scripts)).slice(0, limit);
    for (const r of out) {
      this.issued.delete(r.id);
      this.issued.set(r.id, r);
    }
    while (this.issued.size > 600) this.issued.delete(this.issued.keys().next().value!);
    return out;
  }

  private async find(raw: string, scripts: boolean): Promise<Result[]> {
    const q = raw.trim();
    if (raw.startsWith(' ') || raw.startsWith("'")) return this.files(q.replace(/^'/, ''), false);
    if (!q) return this.homeScreen();
    if (q.startsWith('>')) {
      const command = q.slice(1).trim();
      return command ? [{ id: `shell:${command}`, title: command, subtitle: 'Run in your shell; output goes to the bubble', glyph: '❯', action: { type: 'shell', command } }] : [];
    }
    if (q.startsWith('?')) return [this.chat(q.slice(1).trim())];
    if (/^[/~]/.test(q)) return this.paths(q);
    const verb = /^(open|find)\s+(.+)$/i.exec(q);
    if (verb) return this.files(verb[2], verb[1].toLowerCase() === 'find');

    const word = q.split(/\s+/)[0], rest = q.slice(word.length).trim();
    const filterAt = this.config().scriptFilters.findIndex((f) => f.keyword === word);
    if (scripts && filterAt >= 0) return this.script(this.config().scriptFilters[filterAt], filterAt, rest);

    const found: Ranked[] = [];
    const sum = calculate(q);
    if (sum !== null) found.push({ id: `calc:${q}`, title: String(sum), subtitle: 'Copy to clipboard', glyph: '🟰', action: { type: 'copy', text: String(sum) }, score: 200 });
    const url = asUrl(q);
    if (url) found.push({ id: `url:${url}`, title: url, subtitle: 'Open in browser', glyph: '🌐', action: { type: 'url', url }, score: 150 });
    const engine = this.config().searches[word];
    if (Object.hasOwn(this.config().searches, word) && engine && rest) {
      found.push({ id: `search:${word}:${rest}`, title: `${engine.name}: ${rest}`, subtitle: 'Search the web', glyph: '🔎', action: { type: 'url', url: fillUrl(engine.url, rest) }, score: 140 });
    }
    for (const a of this.apps) {
      const s = Math.max(score(q, a.name), a.keywords ? score(q, a.keywords) * 0.6 : 0);
      if (s) found.push({ id: `app:${a.path}`, title: a.name, subtitle: a.path, glyph: '▣', iconOf: a.path, action: { type: 'open', path: a.path }, alt: { type: 'reveal', path: a.path }, score: s });
    }
    for (const c of this.commands.values()) {
      const keyed = c.keyword === word;
      const s = keyed ? 120 : score(q, c.title);
      if (s) found.push({ id: `command:${c.id}`, title: c.title, subtitle: c.subtitle ?? `From ${c.agent ?? 'an agent'}`, glyph: c.glyph ?? '✨', action: { type: 'command', id: c.id, arg: keyed ? rest : '' }, score: s });
    }
    const add = (id: string, title: string, glyph: string, subtitle: string, action: Action) => {
      const s = Math.max(score(q, title), score(q, id.split(':')[1]));
      if (s) found.push({ id, title, subtitle, glyph, action, score: s });
    };
    for (const c of CARE_ACTIONS) add(`care:${c}`, CARE_TITLES[c][0], CARE_TITLES[c][1], 'Care', { type: 'care', care: c });
    for (const [name, title, glyph] of PET) add(`pet:${name}`, title, glyph, 'Sprig', { type: 'pet', name });
    for (const [name, s] of Object.entries(SYSTEM)) add(`system:${name}`, s.title, '⌘', 'System', { type: 'system', name });

    found.sort((a, b) => this.weight(b) - this.weight(a));
    const top: Result[] = found.slice(0, 7).map(({ score: _s, ...r }) => r);
    return [...top, ...this.fallbacks(q)];
  }

  private weight(r: Ranked): number { return r.score + Math.min(25, Math.log2(1 + (this.usage[r.id] ?? 0)) * 6); }

  private homeScreen(): Result[] {
    const pick = (ids: string[]): Result[] => ids.map((id) => {
      const [kind, name] = id.split(':');
      if (kind === 'care') return { id, title: CARE_TITLES[name as CareAction][0], glyph: CARE_TITLES[name as CareAction][1], subtitle: 'Care', action: { type: 'care', care: name as CareAction } };
      const p = PET.find(([n]) => n === name)!;
      return { id, title: p[1], glyph: p[2], subtitle: 'Sprig', action: { type: 'pet', name } };
    });
    return pick(['care:water', 'care:sun', 'care:play', 'pet:status']);
  }

  private chat(text: string): Result {
    return { id: `chat:${text}`, title: text ? `Ask Sprig: ${text}` : 'Ask Sprig…', subtitle: 'Talk to whoever is behind the leaves', glyph: '💬', action: { type: 'chat', text } };
  }

  private fallbacks(q: string): Result[] {
    const out = [this.chat(q)];
    const key = this.config().fallbackSearch, engine = this.config().searches[key];
    if (engine) out.push({ id: `search:${key}:${q}`, title: `${engine.name}: ${q}`, subtitle: 'Search the web', glyph: '🔎', action: { type: 'url', url: fillUrl(engine.url, q) } });
    if (hasAlfred()) out.push({ id: `alfred:${q}`, title: `Alfred: ${q}`, subtitle: 'Hand this query to Alfred', glyph: '🎩', action: { type: 'alfred', query: q } });
    return out;
  }

  private async files(q: string, reveal: boolean): Promise<Result[]> {
    return (await findFiles(q)).map((p) => fileResult(p, reveal));
  }

  private async paths(q: string): Promise<Result[]> {
    const list = await listPath(q);
    const tilde = (p: string) => q.startsWith('~') && p.startsWith(homedir()) ? '~' + p.slice(homedir().length) : p;
    return list.map(({ path, dir }) => {
      const r = fileResult(path, false);
      // Enter walks into a folder; the modifier opens it.
      return dir ? { ...r, subtitle: 'Enter to go inside', action: { type: 'fill', query: tilde(path) + '/' }, alt: { type: 'open', path } } : r;
    });
  }

  private async script(f: ScriptFilter, at: number, arg: string): Promise<Result[]> {
    const stdout = await new Promise<string>((res) => {
      execFile(f.command[0], [...f.command.slice(1), arg], { timeout: 5000, maxBuffer: 4 << 20 }, (_e, out) => res(out ?? ''));
    });
    return parseScriptFilter(stdout).map((it, i) => ({
      id: `script:${f.keyword}:${it.uid ?? it.arg ?? i}`,
      title: it.title, subtitle: it.subtitle ?? f.title ?? f.keyword, glyph: '⚡',
      action: it.valid === false
        ? { type: 'fill', query: `${f.keyword} ${it.autocomplete ?? arg}` }
        : { type: 'script', filter: at, arg: it.arg ?? it.title },
    }));
  }
}

export interface FilterItem { uid?: string; title: string; subtitle?: string; arg?: string; valid?: boolean; autocomplete?: string }

/** Reads Alfred's Script Filter JSON, so existing scripts work unchanged. */
export function parseScriptFilter(stdout: string): FilterItem[] {
  try {
    const items = JSON.parse(stdout)?.items;
    if (!Array.isArray(items)) return [];
    return items.filter((i) => typeof i?.title === 'string').map((i) => ({ ...i, arg: Array.isArray(i.arg) ? i.arg.join(' ') : i.arg }));
  } catch { return [{ title: 'That script did not return Script Filter JSON', valid: false }]; }
}

function fileResult(path: string, reveal: boolean): Result {
  const open: Action = { type: 'open', path }, show: Action = { type: 'reveal', path };
  return { id: `${reveal ? 'reveal' : 'file'}:${path}`, title: basename(path), subtitle: dirname(path).replace(homedir(), '~'), glyph: '📄', iconOf: path, action: reveal ? show : open, alt: reveal ? open : show };
}

const fillUrl = (template: string, q: string) => template.replace('{q}', () => encodeURIComponent(q));

export function asUrl(q: string): string | null {
  if (/\s/.test(q)) return null;
  if (/^https?:\/\/\S+$/i.test(q)) return q;
  if (/^localhost(:\d+)?(\/\S*)?$/.test(q)) return `http://${q}`;
  if (/^([a-z0-9-]+\.)+(com|org|net|io|dev|app|ai|co|edu|gov|me|sh|xyz|uk|de|ca|eu)(:\d+)?(\/\S*)?$/i.test(q)) return `https://${q}`;
  return null;
}
