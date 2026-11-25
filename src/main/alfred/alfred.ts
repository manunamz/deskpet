// Runs what is installed in Alfred: workflows, custom web searches and snippets.
// A workflow is only run here if every step it could reach is understood. Otherwise the query goes to Alfred.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { readPlist } from './plist.ts';

type Vars = Record<string, string>;
interface Obj { uid: string; type: string; config: any }
interface Link { to: string; modifiers: number; from?: string }

export interface Workflow { dir: string; id: string; name: string; bundle: string; vars: Vars; objects: Map<string, Obj>; links: Map<string, Link[]> }
export interface Input { workflow: Workflow; object: Obj; kind: 'keyword' | 'filter' | 'list'; keyword: string; title: string; subtitle: string; argument: 'required' | 'optional' | 'none'; spaced: boolean }
export interface Row { uid?: string; title: string; subtitle?: string; arg?: string; valid: boolean; autocomplete?: string; icon?: string; vars: Vars; cmd?: { arg?: string; subtitle?: string; valid: boolean; vars: Vars } }
export interface Job { workflow: string; object: string; arg: string; vars: Vars; modifier: number }

export interface Hands {
  copy(text: string): void;
  say(text: string): void;
  /** Runs macOS `open`. */
  open(args: string[]): Promise<void>;
}

export const CMD = 1048576;
const KEYS = { 0: 'required', 1: 'optional', 2: 'none' } as const;
const PLACEHOLDER = /\{(?!query\}|var:|allvars\})(clipboard|date|time|datetime|isodate|random|cursor|const|snippet|query)\b[^}]*\}/;

/** How each of Alfred's script languages is started: interpreter, then the flags before the script. */
const LANGS: Record<number, [string, string[], string[]]> = {
  0: ['/bin/bash', ['-c'], ['bash']],
  1: ['/usr/bin/php', ['-r'], ['--']],
  2: ['/usr/bin/ruby', ['-e'], ['--']],
  3: ['/usr/bin/python', ['-c'], []],
  4: ['/usr/bin/perl', ['-e'], ['--']],
  5: ['/bin/zsh', ['-c'], ['zsh']],
  6: ['/usr/bin/osascript', ['-e'], []],
  7: ['/usr/bin/osascript', ['-l', 'JavaScript', '-e'], []],
  11: ['/bin/zsh', ['--no-rcs', '-c'], ['zsh']],
};

export function preferencesDir(): string | null {
  if (process.platform !== 'darwin') return null;
  try {
    const { current } = JSON.parse(readFileSync(join(homedir(), 'Library/Application Support/Alfred/prefs.json'), 'utf8'));
    return typeof current === 'string' && existsSync(current) ? current : null;
  } catch { return null; }
}

export class Alfred {
  workflows = new Map<string, Workflow>();
  inputs: Input[] = [];
  searches: Record<string, { name: string; url: string }> = {};
  snippets: { name: string; keyword: string; text: string }[] = [];
  private prefs: string | null;
  private running: AbortController | null = null;

  constructor(prefs = preferencesDir()) { this.prefs = prefs; }

  async load(): Promise<void> {
    if (!this.prefs) return;
    const root = join(this.prefs, 'workflows');
    const found = await Promise.all((await readdir(root).catch(() => [])).map((id) => readWorkflow(join(root, id), id).catch(() => null)));
    this.workflows = new Map(found.filter((w) => w !== null).map((w) => [w.id, w]));
    this.inputs = [...this.workflows.values()].flatMap(inputsOf);

    const sites = (await readPlist(join(this.prefs, 'preferences/features/websearch/prefs.plist')))?.customSites ?? {};
    this.searches = {};
    for (const s of Object.values<any>(sites)) {
      if (s?.enabled === false || typeof s?.keyword !== 'string' || !s.keyword || typeof s.url !== 'string') continue;
      this.searches[s.keyword] = { name: String(s.text ?? s.keyword).replace(/\s*(for\s+)?['"]?\{query\}['"]?/i, ''), url: s.url.replace('{query}', '{q}') };
    }
    this.snippets = [];
    for (const rel of await readdir(join(this.prefs, 'snippets'), { recursive: true }).catch(() => [] as string[])) {
      if (!rel.endsWith('.json')) continue;
      try {
        const s = JSON.parse(await readFile(join(this.prefs, 'snippets', rel), 'utf8')).alfredsnippet;
        // Snippets with live placeholders need Alfred to fill them in.
        if (typeof s?.snippet === 'string' && !PLACEHOLDER.test(s.snippet)) this.snippets.push({ name: s.name ?? '', keyword: s.keyword ?? '', text: s.snippet });
      } catch { /* not a snippet */ }
    }
  }

  /** Inputs this query addresses, with the argument left over. */
  match(query: string): { input: Input; arg: string }[] {
    const out: { input: Input; arg: string }[] = [];
    for (const input of this.inputs) {
      const { keyword: k } = input;
      if (query === k) out.push({ input, arg: '' });
      else if (query.startsWith(`${k} `) && input.argument !== 'none') out.push({ input, arg: query.slice(k.length + 1).trim() });
      else if (!input.spaced && input.argument !== 'none' && query.startsWith(k)) out.push({ input, arg: query.slice(k.length).trim() });
    }
    return out;
  }

  /** Whether everything downstream of an object can be run here. */
  runnable(w: Workflow, uid: string, modifier = 0): boolean {
    const seen = new Set<string>();
    const ok = (id: string, mod: number): boolean => {
      for (const l of this.next(w, id, mod)) {
        if (seen.has(l.to)) continue;
        seen.add(l.to);
        const o = w.objects.get(l.to);
        if (!o || !supported(w, o) || !ok(o.uid, 0)) return false;
      }
      return true;
    };
    return this.next(w, uid, modifier).length > 0 && ok(uid, modifier);
  }

  hasModifier(w: Workflow, uid: string): boolean { return (w.links.get(uid) ?? []).some((l) => l.modifiers === CMD); }

  /** Rows from a script or list filter. Null means this one has to go to Alfred. Undefined means a newer keystroke won. */
  async rows({ workflow: w, object: o, kind }: Input, arg: string): Promise<Row[] | null | undefined> {
    const c = o.config;
    this.running?.abort();
    const turn = this.running = new AbortController();
    if (kind === 'list') {
      const items = parseRows(`{"items":${c.items}}`, w.dir);
      return items && narrow(items, arg);
    }
    if (!scriptable(w, c)) return null;
    await new Promise((r) => setTimeout(r, 120));
    if (turn.signal.aborted) return undefined;
    const own = c.alfredfiltersresults === true;
    const out = await this.script(w, c, own ? '' : arg, w.vars, 12_000, turn.signal);
    if (turn.signal.aborted) return undefined;
    const items = parseRows(out, w.dir);
    return items && own ? narrow(items, arg) : items;
  }

  async perform(job: Job, hands: Hands): Promise<void> {
    const w = this.workflows.get(job.workflow);
    if (!w) return;
    const budget = { steps: 200 };
    await this.follow(w, job.object, job.modifier, job.arg, { ...w.vars, ...job.vars }, hands, budget);
  }

  private next(w: Workflow, uid: string, modifier: number): Link[] {
    const all = w.links.get(uid) ?? [];
    const exact = all.filter((l) => l.modifiers === modifier);
    return exact.length || modifier === 0 ? exact : all.filter((l) => l.modifiers === 0);
  }

  private async follow(w: Workflow, uid: string, modifier: number, arg: string, vars: Vars, hands: Hands, budget: { steps: number }, branch?: string): Promise<void> {
    for (const l of this.next(w, uid, modifier)) {
      if (branch !== undefined && (l.from ?? ELSE) !== branch) continue;
      const o = w.objects.get(l.to);
      if (!o || budget.steps-- <= 0) return;
      await this.step(w, o, arg, vars, hands, budget);
    }
  }

  private async step(w: Workflow, o: Obj, arg: string, vars: Vars, hands: Hands, budget: { steps: number }): Promise<void> {
    const c = o.config;
    const fill = (s: unknown) => expand(String(s ?? ''), arg, vars);
    const orQuery = (s: unknown) => (s ? fill(s) : arg);
    let out = arg, next = vars, branch: string | undefined;
    switch (short(o.type)) {
      case 'action.script': {
        const r = unwrap(await this.script(w, c, arg, vars, 60_000));
        out = r.arg;
        next = { ...vars, ...r.vars };
        break;
      }
      case 'action.applescript':
        out = (await exec('/usr/bin/osascript', ['-e', `${c.applescript}\non run argv\nalfred_script(item 1 of argv)\nend run`, '--', arg], { cwd: w.dir, env: env(w, vars, this.prefs), timeout: 60_000 })).replace(/\n$/, '');
        break;
      case 'action.openurl': {
        const url = c.url && c.url !== '{query}' ? expand(c.url, encodeURIComponent(arg), vars) : arg.trim();
        await hands.open([...(c.browser ? ['-b', c.browser] : []), '-u', /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`]);
        break;
      }
      case 'action.openfile': {
        const how = c.openwith ? [c.openwith.includes('/') ? '-a' : '-b', c.openwith] : [];
        await hands.open([...how, home(orQuery(c.sourcefile))]);
        break;
      }
      case 'action.revealfile': await hands.open(['-R', home(orQuery(c?.path))]); break;
      case 'action.launchfiles': for (const p of c.paths) await hands.open([home(fill(p))]); break;
      case 'output.clipboard': hands.copy(c.clipboardtext ? (c.ignoredynamicplaceholders ? c.clipboardtext.replace('{query}', () => arg) : fill(c.clipboardtext)) : arg); break;
      case 'output.notification':
        if (!c.onlyshowifquerypopulated || arg) hands.say([fill(c.title), orQuery(c.text)].filter(Boolean).join('\n'));
        break;
      case 'output.largetype': hands.say(orQuery(c.largetypetext)); break;
      case 'utility.argument': {
        next = { ...vars };
        for (const [k, v] of Object.entries(c.variables ?? {})) next[k] = fill(v);
        out = c.passthroughargument ? arg : fill(c.argument);
        break;
      }
      case 'utility.delay': await new Promise((r) => setTimeout(r, Math.min(60, Number(fill(c.seconds)) || 0) * 1000)); break;
      case 'utility.transform': out = arg.trim(); break;
      case 'utility.filter': if (!equal(c, orQuery(c.inputstring), fill(c.matchstring))) return; break;
      case 'utility.conditional': {
        const hit = c.conditions.find((k: any) => equal(k, orQuery(k.inputstring), fill(k.matchstring)));
        // The else output is the one that is not any condition's; it may have no id at all.
        branch = hit ? hit.uid : (w.links.get(o.uid) ?? []).find((l) => !c.conditions.some((k: any) => k.uid === l.from))?.from ?? ELSE;
        break;
      }
      case 'output.callexternaltrigger': {
        const target = [...w.objects.values()].find((t) => short(t.type) === 'trigger.external' && t.config.triggerid === c.externaltriggerid);
        if (target) await this.follow(w, target.uid, 0, c.passinputasargument ? arg : fill(c.argument), c.passvariables ? vars : w.vars, hands, budget);
        return;
      }
    }
    await this.follow(w, o.uid, 0, out, next, hands, budget, branch);
  }

  private async script(w: Workflow, c: any, arg: string, vars: Vars, timeout: number, signal?: AbortSignal): Promise<string> {
    const e = env(w, vars, this.prefs);
    await Promise.all([mkdir(e.alfred_workflow_data, { recursive: true }), mkdir(e.alfred_workflow_cache, { recursive: true })]).catch(() => {});
    const args = c.argumenttreatemptyqueryasnil && !arg ? [] : [arg];
    const opts = { cwd: w.dir, env: e, timeout, signal };
    if (c.type === 8) return exec(join(w.dir, c.scriptfile), args, opts);
    const [bin, before, after] = LANGS[c.type];
    // Only the {query} style is substituted into the source, escaped as the workflow asked.
    const source = c.scriptargtype === 0 ? c.script.replaceAll('{query}', () => escape(arg, c.escaping ?? 0)) : c.script;
    return exec(bin, [...before, source, ...after, ...args], opts);
  }
}

const ELSE = '';
const short = (type: string) => type.replace('alfred.workflow.', '');
const home = (p: string) => (p.trim().startsWith('~/') ? homedir() + p.trim().slice(1) : p.trim());

const SIMPLE = new Set(['action.openfile', 'action.revealfile', 'action.launchfiles', 'output.notification', 'output.largetype', 'utility.argument', 'utility.junction', 'utility.delay', 'utility.debug']);

function supported(w: Workflow, o: Obj): boolean {
  const c = o.config, t = short(o.type);
  const text = JSON.stringify({ ...c, script: '', applescript: '' });
  if (t === 'output.clipboard') return c.ignoredynamicplaceholders === true || !PLACEHOLDER.test(text);
  if (PLACEHOLDER.test(text)) return false;
  if (SIMPLE.has(t)) return t !== 'action.launchfiles' || (Array.isArray(c.paths) && !c.toggle);
  switch (t) {
    case 'action.script': return scriptable(w, c);
    case 'action.applescript': return /on\s+alfred_script\s*\(/i.test(c.applescript ?? '');
    case 'action.openurl': return true;
    case 'utility.transform': return c.type === 0;
    case 'utility.filter': return c.matchmode === 0;
    case 'utility.conditional': return Array.isArray(c.conditions) && c.conditions.every((k: any) => k.matchmode === 0);
    case 'output.callexternaltrigger': return c.workflowbundleid === 'self' && runsOn(w, c.externaltriggerid);
    default: return false;
  }
}

// What a trigger leads to is checked one level deep; a trigger that calls another goes to Alfred.
function runsOn(w: Workflow, trigger: string): boolean {
  const start = [...w.objects.values()].find((t) => short(t.type) === 'trigger.external' && t.config.triggerid === trigger);
  if (!start) return false;
  const seen = new Set<string>([start.uid]), queue = [start.uid];
  while (queue.length) {
    for (const l of w.links.get(queue.pop()!) ?? []) {
      if (seen.has(l.to)) continue;
      seen.add(l.to);
      const o = w.objects.get(l.to);
      if (!o || short(o.type) === 'output.callexternaltrigger' || !supported(w, o)) return false;
      queue.push(l.to);
    }
  }
  return true;
}

function scriptable(w: Workflow, c: any): boolean {
  if (c.type === 8) return !!c.scriptfile && existsSync(join(w.dir, c.scriptfile));
  return Object.hasOwn(LANGS, c.type) && existsSync(LANGS[c.type][0]) && typeof c.script === 'string';
}

function equal(c: any, a: string, b: string): boolean {
  return c.matchcasesensitive ? a === b : a.toLowerCase() === b.toLowerCase();
}

const own = (vars: Vars, name: string) => (Object.hasOwn(vars, name) ? vars[name] : '');

export function expand(s: string, query: string, vars: Vars): string {
  return s.replace(/\{query\}|\{var:([^}]+)\}/g, (_w, name?: string) => (name === undefined ? query : own(vars, name)));
}

/** Alfred's escaping bits: spaces, backquotes, double quotes, brackets, semicolons, dollars, backslashes. */
export function escape(s: string, bits: number): string {
  const set = (bits & 1 ? ' ' : '') + (bits & 2 ? '`' : '') + (bits & 4 ? '"' : '') + (bits & 8 ? '()[]{}' : '') + (bits & 16 ? ';' : '') + (bits & 32 ? '$' : '') + (bits & 64 ? '\\' : '');
  return [...s].map((ch) => (set.includes(ch) ? `\\${ch}` : ch)).join('');
}

function unwrap(out: string): { arg: string; vars: Vars } {
  if (out.trimStart().startsWith('{')) {
    try {
      const a = JSON.parse(out).alfredworkflow;
      if (a) return { arg: asText(a.arg) ?? '', vars: asVars(a.variables) };
    } catch { /* plain text that starts with a brace */ }
  }
  return { arg: out, vars: {} };
}

const asText = (v: unknown): string | undefined => (Array.isArray(v) ? v.join('\t') : v === undefined || v === null ? undefined : String(v));
const asVars = (v: unknown): Vars => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).map(([k, x]) => [k, asText(x) ?? '']));

/** Script Filter JSON. Null if it is something else, such as the old XML format. */
export function parseRows(out: string, dir: string): Row[] | null {
  let json: any;
  try { json = JSON.parse(out); } catch {
    // Alfred forgives trailing commas.
    try { json = JSON.parse(out.replace(/,(\s*[}\]])/g, '$1')); } catch { return null; }
  }
  if (!Array.isArray(json?.items)) return null;
  const shared = asVars(json.variables);
  return json.items.filter((i: any) => typeof i?.title === 'string').map((i: any): Row => {
    const vars = i.variables === undefined ? shared : asVars(i.variables);
    const cmd = i.mods?.cmd;
    const icon = i.icon?.path && i.icon.type !== 'filetype' ? home(i.icon.path) : undefined;
    return {
      uid: i.uid, title: i.title, subtitle: i.subtitle, arg: asText(i.arg), valid: i.valid !== false, autocomplete: i.autocomplete, vars,
      icon: icon && (isAbsolute(icon) ? icon : join(dir, icon)),
      ...(i.match ? { match: i.match } : {}),
      ...(cmd ? { cmd: { arg: asText(cmd.arg), subtitle: cmd.subtitle, valid: cmd.valid !== false, vars: cmd.variables === undefined ? vars : asVars(cmd.variables) } } : {}),
    };
  });
}

function narrow(rows: Row[], query: string): Row[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    const hay = String((r as any).match ?? r.title).toLowerCase();
    return words.every((w) => hay.split(/[\s\-_/.]+/).some((h) => h.startsWith(w)));
  });
}

function env(w: Workflow, vars: Vars, prefs: string | null): Record<string, string> {
  const lib = join(homedir(), 'Library');
  const key = w.bundle || w.id;
  return {
    ...(process.env as Record<string, string>), ...vars,
    alfred_workflow_bundleid: w.bundle, alfred_workflow_name: w.name, alfred_workflow_uid: w.id, alfred_debug: '0',
    alfred_workflow_data: join(lib, 'Application Support/Alfred/Workflow Data', key),
    alfred_workflow_cache: join(lib, 'Caches/com.runningwithcrayons.Alfred/Workflow Data', key),
    alfred_preferences: prefs ?? '', alfred_version: '5.7',
  };
}

function exec(bin: string, args: string[], opts: { cwd: string; env: Record<string, string>; timeout: number; signal?: AbortSignal }): Promise<string> {
  return new Promise((res) => {
    execFile(bin, args, { ...opts, maxBuffer: 8 << 20 }, (_e, stdout) => res(stdout ?? ''));
  });
}

async function readWorkflow(dir: string, id: string): Promise<Workflow | null> {
  const p = await readPlist(join(dir, 'info.plist'));
  if (!p || p.disabled || !Array.isArray(p.objects)) return null;
  const vars: Vars = {};
  for (const u of p.userconfigurationconfig ?? []) {
    const v = u?.config?.default ?? u?.config?.defaultvalue;
    if (u?.variable) vars[u.variable] = typeof v === 'boolean' ? (v ? '1' : '0') : String(v ?? '');
  }
  Object.assign(vars, asVars(p.variables));
  const chosen = await readPlist(join(dir, 'prefs.plist'));
  for (const [k, v] of Object.entries(chosen ?? {})) vars[k] = typeof v === 'boolean' ? (v ? '1' : '0') : String(v);
  const links = new Map<string, Link[]>();
  for (const [from, list] of Object.entries<any>(p.connections ?? {})) {
    links.set(from, (list ?? []).map((l: any) => ({ to: l.destinationuid, modifiers: l.modifiers ?? 0, from: l.sourceoutputuid })));
  }
  return {
    dir, id, name: p.name ?? id, bundle: p.bundleid ?? '', vars, links,
    objects: new Map(p.objects.map((o: any) => [o.uid, { uid: o.uid, type: o.type, config: o.config ?? {} }])),
  };
}

const KINDS: Record<string, Input['kind']> = { 'input.keyword': 'keyword', 'input.scriptfilter': 'filter', 'input.listfilter': 'list' };

function inputsOf(w: Workflow): Input[] {
  const out: Input[] = [];
  for (const object of w.objects.values()) {
    const kind = KINDS[short(object.type)], c = object.config;
    if (!kind || !c.keyword) continue;
    for (const keyword of expand(c.keyword, '', w.vars).split('||').map((k) => k.trim()).filter(Boolean)) {
      out.push({
        workflow: w, object, kind, keyword, title: expand(c.text ?? c.title ?? '', '{query}', w.vars) || w.name, subtitle: expand(c.subtext ?? '', '{query}', w.vars) || w.name,
        argument: KEYS[(c.argumenttype ?? 1) as 0 | 1 | 2] ?? 'optional', spaced: c.withspace !== false,
      });
    }
  }
  return out;
}
