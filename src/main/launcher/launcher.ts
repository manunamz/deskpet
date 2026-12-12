import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname } from 'node:path';
import type { Config, ScriptFilter } from '../config.ts';
import { careAction, CHARACTER_IDS, characterOf, type Character, type CharacterId } from '../../shared/characters.ts';
import { CARE_ACTIONS, type CareAction } from '../life.ts';
import { type Alfred, CMD, expand, type Input, type Job, type Row } from '../alfred/alfred.ts';
import { calculate } from './calc.ts';
import { lookUp } from './dictionary.ts';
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
  | { type: 'say'; text: string }
  | { type: 'fill'; query: string }
  | { type: 'command'; id: string; arg: string }
  | { type: 'alfred'; query: string }
  | { type: 'script'; filter: number; arg: string }
  | { type: 'pet'; name: string }
  | { type: 'workflow'; job: Job; name: string }
  | { type: 'taunt' }
  | { type: 'become'; character: CharacterId };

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

const petItems = (c: Character): [string, string, string][] => [
  ['talk', `Talk to ${c.name}`, '💬'], ['status', `How is ${c.name}?`, c.glyph], ['home', `Send ${c.name} home`, '🏠'], ['log', 'Thought stream (live log)', '📜'],
  ['tuck', `Tuck ${c.name} away`, '💤'], ['untuck', `Bring ${c.name} back`, c.glyph], ['hide', `Hide ${c.name} completely`, '🫥'], ['tail', `Move ${c.name}'s tail to the other side`, '↔️'],
  ['wander', 'Toggle wandering', '👣'], ['settings', 'Edit Deskpet settings', '⚙️'], ['quit', 'Quit Deskpet', '👋'],
];
const ALFRED_APPS = ['/Applications/Alfred 5.app', '/Applications/Alfred 4.app', '/Applications/Alfred.app'];

const DICTIONARY = process.platform === 'darwin';

export const hasAlfred = () => process.platform === 'darwin' && ALFRED_APPS.some((p) => existsSync(p));

interface Ranked extends Result { score: number }

export class Launcher {
  apps: App[] = [];
  commands = new Map<string, AgentCommand>();
  private issued = new Map<string, Result>();
  private refreshedAt = 0;
  private config: () => Config;
  private usage: Record<string, number>;
  private alfred: Alfred | null;

  constructor(config: () => Config, usage: Record<string, number>, alfred: Alfred | null = null) {
    this.alfred = alfred;
    this.config = config;
    this.usage = usage;
  }

  async refresh(force = false): Promise<void> {
    if (!force && Date.now() - this.refreshedAt < 60_000) return;
    this.refreshedAt = Date.now();
    [this.apps] = await Promise.all([findApps(), this.alfred?.load()]);
  }

  private get who(): Character { return characterOf(this.config().character); }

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
    if (DICTIONARY && (word === 'define' || word === 'spell')) return this.dictionary(word, rest);
    const filterAt = this.config().scriptFilters.findIndex((f) => f.keyword === word);
    if (scripts && filterAt >= 0) return this.script(this.config().scriptFilters[filterAt], filterAt, rest);

    const alfred = this.config().alfred ? this.alfred : null;
    const addressed = alfred?.match(q) ?? [];
    const filters = scripts ? addressed.filter((m) => m.input.kind !== 'keyword') : [];
    if (alfred && filters.length) {
      const rows = (await Promise.all(filters.map((m) => this.workflowRows(alfred, m.input, m.arg, q)))).flat();
      const keyed = addressed.filter((m) => m.input.kind === 'keyword').map((m) => this.workflowKeyword(alfred, m.input, m.arg));
      return [...keyed, ...rows, ...(rows.length + keyed.length ? [] : this.fallbacks(q))];
    }

    const found: Ranked[] = [];
    for (const m of addressed) found.push({ ...(m.input.kind === 'keyword' ? this.workflowKeyword(alfred!, m.input, m.arg) : this.toAlfred(m.input, q)), score: 160 });
    for (const i of alfred?.inputs ?? []) {
      // Not addressed yet: offer to complete the keyword.
      const s = addressed.some((m) => m.input === i) ? 0 : Math.max(score(q, i.keyword), score(q, i.title) * 0.8);
      if (s) found.push({ id: `keyword:${i.workflow.id}:${i.keyword}`, title: i.title.replace('{query}', '…'), subtitle: `${i.workflow.name}: type ${i.keyword}`, glyph: '🎩', iconOf: `${i.workflow.dir}/icon.png`, action: { type: 'fill', query: i.argument === 'none' ? i.keyword : `${i.keyword} ` }, score: s });
    }
    for (const [k, title] of DICTIONARY ? [['define', 'Define a word…'], ['spell', 'Spell a word…']] : []) {
      const s = score(q, k);
      if (s) found.push({ id: `keyword:${k}`, title, subtitle: `Dictionary: type ${k}`, glyph: '📖', action: { type: 'fill', query: `${k} ` }, score: s });
    }
    for (const n of alfred?.snippets ?? []) {
      const s = n.keyword && n.keyword === q ? 130 : word === 'snip' && rest ? score(rest, n.name) : 0;
      if (s) found.push({ id: `snippet:${n.keyword}:${n.name}`, title: n.name || n.keyword, subtitle: `Copy: ${n.text.slice(0, 80)}`, glyph: '📋', action: { type: 'copy', text: n.text }, score: s });
    }
    const sum = calculate(q);
    if (sum !== null) found.push({ id: `calc:${q}`, title: String(sum), subtitle: 'Copy to clipboard', glyph: '🟰', action: { type: 'copy', text: String(sum) }, score: 200 });
    const url = asUrl(q);
    if (url) found.push({ id: `url:${url}`, title: url, subtitle: 'Open in browser', glyph: '🌐', action: { type: 'url', url }, score: 150 });
    const searches = { ...alfred?.searches, ...this.config().searches };
    const engine = Object.hasOwn(searches, word) ? searches[word] : undefined;
    if (engine && rest) {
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
    for (const c of CARE_ACTIONS) add(`care:${this.who.care[c].verb}`, this.who.care[c].title, this.who.care[c].glyph, 'Care', { type: 'care', care: c });
    for (const [name, title, glyph] of petItems(this.who)) add(`pet:${name}`, title, glyph, this.who.name, { type: 'pet', name });
    if (this.who.temper) add('taunt:taunt', this.who.temper.taunt, '😈', 'Not recommended', { type: 'taunt' });
    for (const id of CHARACTER_IDS) {
      if (id === this.config().character) continue;
      const c = characterOf(id);
      add(`become:${id}`, `Switch to ${c.name}`, c.glyph, `A ${c.species}`, { type: 'become', character: id });
    }
    for (const [name, s] of Object.entries(SYSTEM)) add(`system:${name}`, s.title, '⌘', 'System', { type: 'system', name });

    found.sort((a, b) => this.weight(b) - this.weight(a));
    const top: Result[] = found.slice(0, 7).map(({ score: _s, ...r }) => r);
    return [...top, ...this.fallbacks(q)];
  }

  private weight(r: Ranked): number { return r.score + Math.min(25, Math.log2(1 + (this.usage[r.id] ?? 0)) * 6); }

  private homeScreen(): Result[] {
    const pick = (ids: string[]): Result[] => ids.map((id) => {
      const [kind, word] = id.split(':');
      const name = kind === 'care' ? careAction(this.who, word)! : word;
      if (kind === 'care') return { id, title: this.who.care[name as CareAction].title, glyph: this.who.care[name as CareAction].glyph, subtitle: 'Care', action: { type: 'care', care: name as CareAction } };
      const p = petItems(this.who).find(([n]) => n === name)!;
      return { id, title: p[1], glyph: p[2], subtitle: this.who.name, action: { type: 'pet', name } };
    });
    return pick([...CARE_ACTIONS.map((c) => `care:${this.who.care[c].verb}`), 'pet:status']);
  }

  private chat(text: string): Result {
    return { id: `chat:${text}`, title: text ? `Ask ${this.who.name}: ${text}` : `Ask ${this.who.name}…`, subtitle: this.who.behind, glyph: '💬', action: { type: 'chat', text } };
  }

  private fallbacks(q: string): Result[] {
    const out = [this.chat(q)];
    const key = this.config().fallbackSearch, engine = this.config().searches[key];
    if (engine) out.push({ id: `search:${key}:${q}`, title: `${engine.name}: ${q}`, subtitle: 'Search the web', glyph: '🔎', action: { type: 'url', url: fillUrl(engine.url, q) } });
    if (this.config().alfred && hasAlfred()) out.push({ id: `alfred:${q}`, title: `Alfred: ${q}`, subtitle: 'Hand this query to Alfred', glyph: '🎩', action: { type: 'alfred', query: q } });
    return out;
  }

  /** Like Alfred's: definitions open in Dictionary, spellings are copied. */
  private async dictionary(how: 'define' | 'spell', w: string): Promise<Result[]> {
    const ask = (word: string, subtitle: string): Result => ({ id: `${how}:${word}`, title: word, subtitle, glyph: '📖', action: { type: 'fill', query: `${how} ${word}` } });
    if (!w) return [{ ...ask('…', `Type the word to ${how}`), action: { type: 'fill', query: `${how} ` } }];
    const found = await lookUp(w);
    if (!found) return [];
    const { entry: e, guesses, completions } = found;
    if (how === 'define') {
      if (!e) {
        const near = [...new Set([...guesses, ...completions])].slice(0, 8).map((g) => ask(g, `Not ${w}? Define ${g}`));
        return near.length ? near : [{ ...ask(w, 'Not in the dictionary'), action: { type: 'fill', query: `define ${w}` } }];
      }
      return e.senses.slice(0, 8).map((s, i) => ({
        id: `define:${e.word}:${i}`, title: i ? `${e.word}${s.pos ? `, ${s.pos}` : ''}` : `${e.word}  ${e.sound}${s.pos ? `  ${s.pos}` : ''}`, subtitle: s.text,
        glyph: '📖', action: { type: 'url', url: `dict://${encodeURIComponent(e.word)}` }, alt: { type: 'say', text: e.full },
      }));
    }
    // Half a word is likelier to be on its way to a completion than misspelled.
    const words = [...new Set([...(e || !guesses.length ? [w] : []), ...guesses.slice(0, 4), ...completions.slice(0, 4), ...guesses, ...completions])].slice(0, 9);
    return words.map((word) => ({
      id: `spell:${word}`, title: word, subtitle: word === w ? 'Spelled right. Copy it' : 'Copy it', glyph: '📖',
      action: { type: 'copy', text: word }, alt: { type: 'fill', query: `define ${word}` },
    }));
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

  private toAlfred(i: Input, q: string): Result {
    return { id: `alfred:${q}`, title: i.title.replace('{query}', q.slice(i.keyword.length).trim()), subtitle: `${i.workflow.name}: continues in Alfred`, glyph: '🎩', iconOf: `${i.workflow.dir}/icon.png`, action: { type: 'alfred', query: q } };
  }

  private workflowKeyword(alfred: Alfred, i: Input, arg: string): Result {
    const { workflow: w, object: o } = i;
    const q = arg ? `${i.keyword} ${arg}` : i.keyword;
    const job = (modifier: number): Action => alfred.runnable(w, o.uid, modifier)
      ? { type: 'workflow', name: w.name, job: { workflow: w.id, object: o.uid, arg, vars: {}, modifier } }
      : { type: 'alfred', query: q };
    const waiting = i.argument === 'required' && !arg;
    const base = this.toAlfred(i, q);
    const action: Action = waiting ? { type: 'fill', query: `${i.keyword} ` } : job(0);
    return {
      ...base, id: `workflow:${w.id}:${o.uid}`, title: i.title.replace('{query}', arg || '…'),
      subtitle: action.type === 'alfred' ? base.subtitle : expand(i.subtitle, arg, w.vars), action,
      ...(!waiting && alfred.hasModifier(w, o.uid) ? { alt: job(CMD) } : {}),
    };
  }

  private async workflowRows(alfred: Alfred, i: Input, arg: string, q: string): Promise<Result[]> {
    const { workflow: w, object: o } = i;
    if (i.argument === 'required' && !arg) return [this.workflowKeyword(alfred, i, arg)];
    const rows = await alfred.rows(i, arg);
    if (rows === undefined) return [];
    if (rows === null) return [this.toAlfred(i, q)];
    const job = (r: Row, modifier: number): Action => {
      const mod = modifier && r.cmd ? r.cmd : null;
      const given = mod?.arg ?? r.arg ?? '';
      return alfred.runnable(w, o.uid, modifier)
        ? { type: 'workflow', name: w.name, job: { workflow: w.id, object: o.uid, arg: given, vars: mod?.vars ?? r.vars, modifier } }
        : { type: 'alfred', query: q };
    };
    return rows.map((r, n) => ({
      id: `workflow:${w.id}:${o.uid}:${r.uid ?? `${n}:${r.title}`}`, title: r.title, subtitle: r.subtitle ?? w.name, glyph: '🎩', iconOf: r.icon ?? `${w.dir}/icon.png`,
      action: r.valid ? job(r, 0) : { type: 'fill', query: r.autocomplete === undefined ? q : `${i.keyword}${i.spaced ? ' ' : ''}${r.autocomplete}` },
      ...((r.cmd?.valid || (r.valid && alfred.hasModifier(w, o.uid))) ? { alt: job(r, CMD) } : {}),
    }));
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
