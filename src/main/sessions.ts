// Follows Claude Code sessions: hooks say what each one is doing, its transcript says what it is thinking.
import { open, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, sep } from 'node:path';

export type Activity = 'idle' | 'thinking' | 'working' | 'needs';
export type Kind = 'you' | 'thought' | 'said' | 'did' | 'error' | 'note';
export interface Entry { at: number; kind: Kind; text: string }
export interface Session { id: string; name: string; activity: Activity; entries: Entry[]; transcript?: string; offset: number; partial: string; eventAt: number; aliveAt: number; startedAt: number }
export interface HookEvent { event: string; session: string; cwd?: string; transcript?: string; tool?: string; notice?: string; at?: number }

export interface Ears {
  /** Something about the set of sessions, or what they are doing, changed. */
  changed(): void;
  entry(session: string, e: Entry): void;
  needs(name: string, asking: boolean): void;
  finished(name: string, ms: number): void;
}

const KEEP = 400;
const FIRST_READ = 300_000;
const STALE = 10 * 60_000;
const FORGET = 12 * 3600_000;

export class Sessions {
  all = new Map<string, Session>();
  private ears: Ears;
  private timer: NodeJS.Timeout | undefined;
  private roots: string[];
  private reading = false;

  constructor(ears: Ears, roots = [join(homedir(), '.claude', 'projects'), ...(process.env.CLAUDE_CONFIG_DIR ? [join(process.env.CLAUDE_CONFIG_DIR, 'projects')] : [])]) {
    this.ears = ears;
    this.roots = roots;
  }

  get activity(): Activity {
    const now = [...this.all.values()].map((s) => s.activity);
    return (['needs', 'working', 'thinking'] as const).find((a) => now.includes(a)) ?? 'idle';
  }

  session(id: string, name = id): Session {
    let s = this.all.get(id);
    if (!s) {
      const now = Date.now();
      s = { id, name, activity: 'idle', entries: [], offset: -1, partial: '', eventAt: 0, aliveAt: now, startedAt: now };
      this.all.set(id, s);
      this.ears.changed();
    }
    return s;
  }

  note(id: string, name: string, kind: Kind, text: string): void {
    this.add(this.session(id, name), { at: Date.now(), kind, text });
  }

  async hook(e: HookEvent): Promise<void> {
    const at = e.at ?? Date.now();
    const s = this.session(e.session, basename(e.cwd ?? '') || 'claude');
    // Hooks run side by side, so a slow one can land after the turn has ended.
    if (at < s.eventAt) return;
    s.eventAt = at;
    s.aliveAt = Date.now();
    if (e.transcript && !s.transcript) s.transcript = await this.allowed(e.transcript);
    switch (e.event) {
      case 'UserPromptSubmit': s.startedAt = Date.now(); this.set(s, 'thinking'); break;
      case 'PreToolUse':
        if (e.tool === 'AskUserQuestion' || e.tool === 'ExitPlanMode') this.ask(s, true);
        else this.set(s, 'working');
        break;
      case 'PostToolUse':
      case 'PostToolUseFailure': this.set(s, 'thinking'); break;
      case 'Notification':
        if (e.notice === 'idle_prompt') this.ask(s, false);
        else if (e.notice === 'permission_prompt' || e.notice === 'elicitation_dialog') this.ask(s, true);
        break;
      case 'Stop':
      case 'StopFailure': {
        const was = s.activity;
        this.set(s, 'idle');
        if (was !== 'idle') this.ears.finished(s.name, Date.now() - s.startedAt);
        break;
      }
      case 'SessionEnd': this.set(s, 'idle'); this.all.delete(s.id); this.ears.changed(); break;
    }
    this.watch();
  }

  private ask(s: Session, asking: boolean): void {
    if (asking) { if (s.activity === 'needs') return; this.set(s, 'needs'); }
    this.ears.needs(s.name, asking);
  }

  private set(s: Session, a: Activity): void {
    if (s.activity === a) return;
    s.activity = a;
    this.ears.changed();
  }

  private add(s: Session, e: Entry): void {
    s.entries.push(e);
    if (s.entries.length > KEEP) s.entries.shift();
    this.ears.entry(s.id, e);
  }

  /** Only Claude's own transcripts may be read, whatever path a caller sends. */
  private async allowed(path: string): Promise<string | undefined> {
    if (!path.endsWith('.jsonl')) return undefined;
    const real = await realpath(path).catch(() => undefined);
    if (!real) return undefined;
    for (const r of this.roots) {
      const root = await realpath(r).catch(() => undefined);
      if (root && real.startsWith(root + sep)) return real;
    }
    return undefined;
  }

  private watch(): void {
    this.timer ??= setInterval(() => void this.poll(), 700);
  }

  async poll(): Promise<void> {
    if (this.reading) return;
    this.reading = true;
    try {
      const now = Date.now();
      for (const s of this.all.values()) {
        if (s.transcript) await this.read(s).catch(() => {});
        if (s.activity !== 'idle' && s.activity !== 'needs' && now - s.aliveAt > STALE) this.set(s, 'idle');
        if (s.transcript && now - s.aliveAt > FORGET) { this.all.delete(s.id); this.ears.changed(); }
      }
      if (![...this.all.values()].some((s) => s.transcript)) { clearInterval(this.timer); this.timer = undefined; }
    } finally { this.reading = false; }
  }

  private async read(s: Session): Promise<void> {
    const { size } = await stat(s.transcript!);
    let skip = false;
    if (s.offset < 0) { s.offset = Math.max(0, size - FIRST_READ); skip = s.offset > 0; }
    if (size < s.offset) { s.offset = 0; s.partial = ''; }
    if (size === s.offset) return;
    const f = await open(s.transcript!, 'r');
    let chunk: Buffer;
    try {
      const want = Math.min(size - s.offset, 4 << 20);
      const got = await f.read(Buffer.alloc(want), 0, want, s.offset);
      chunk = got.buffer.subarray(0, got.bytesRead);
    } finally { await f.close(); }
    // Stop at the last whole line, so a character is never cut in half.
    const end = chunk.lastIndexOf(10) + 1;
    if (!end) { if (chunk.length === 4 << 20) s.offset += chunk.length; return; }
    s.offset += end;
    s.aliveAt = Date.now();
    const lines = chunk.subarray(0, end).toString('utf8').split('\n');
    if (skip) lines.shift();
    for (const line of lines) {
      const { entries, interrupted } = parseLine(line);
      for (const e of entries) this.add(s, e);
      if (interrupted) this.set(s, 'idle');
    }
  }
}

const clip = (s: string, n = 4000) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** One line of a transcript as things worth reading. Tool output stays out unless it failed. */
export function parseLine(line: string): { entries: Entry[]; interrupted: boolean } {
  const none = { entries: [], interrupted: false };
  if (!line.trim()) return none;
  let d: any;
  try { d = JSON.parse(line); } catch { return none; }
  if ((d.type !== 'assistant' && d.type !== 'user') || d.isMeta) return none;
  const at = Date.parse(d.timestamp) || Date.now();
  const content = d.message?.content;
  const blocks: any[] = typeof content === 'string' ? [{ type: 'text', text: content }] : Array.isArray(content) ? content : [];
  const entries: Entry[] = [];
  let interrupted = false;
  const add = (kind: Kind, text: unknown) => { if (typeof text === 'string' && text.trim()) entries.push({ at, kind, text: clip(text.trim()) }); };
  for (const b of blocks) {
    if (d.type === 'assistant') {
      if (b.type === 'thinking') add('thought', b.thinking);
      else if (b.type === 'text') add('said', b.text);
      else if (b.type === 'tool_use') add('did', describeTool(b.name, b.input));
    } else if (b.type === 'text' && typeof b.text === 'string') {
      if (b.text.startsWith('[Request interrupted')) { interrupted = true; add('note', 'Interrupted'); }
      else if (!/^\s*<(system-reminder|local-command|command-|task-notification|bash-)/.test(b.text)) add('you', b.text);
    } else if (b.type === 'tool_result' && b.is_error) {
      const t = typeof b.content === 'string' ? b.content : (b.content ?? []).map((c: any) => c.text ?? '').join('\n');
      add('error', clip(t, 600));
    }
  }
  return { entries, interrupted };
}

function describeTool(name: string, input: any): string {
  const what = input?.description ?? input?.file_path ?? input?.pattern ?? input?.query ?? input?.url ?? input?.skill ?? input?.command ?? input?.prompt ?? '';
  return what ? `${name}: ${clip(String(what).split('\n')[0], 200)}` : name;
}
