import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import type { Bus } from './bus.ts';
import { CARE_ACTIONS } from './life.ts';
import type { AgentCommand, Result } from './launcher/launcher.ts';
import type { HookEvent } from './sessions.ts';
import type { Speech } from './speech.ts';
import { ANIMATIONS, EMOTIONS, JOINTS, PROPS, parseAnimation, parsePose, type Animation, type Pose } from '../shared/rig.ts';

export const STATUSES = ['idle', 'listening', 'thinking', 'working'] as const;
export type Status = (typeof STATUSES)[number];

export interface Host {
  bus: Bus;
  speech: Speech;
  state(): unknown;
  say(o: { text: string; id?: string; append?: boolean; done?: boolean; emotion?: string; animation?: string; voice?: boolean; from: string }): string;
  animate(a: Animation, o: { name?: string; times: number }): void;
  stop(): void;
  pose(p: Pose, ms: number): void;
  emotion(name: string, ms: number): void;
  status(s: Status): void;
  move(x: number, y: number | undefined): void;
  /** False if the current character does not know the word. */
  care(word: string): boolean;
  search(q: string): Promise<Result[]>;
  run(id: string, from: string, signal: AbortSignal): Promise<{ ran: boolean; reason?: string }>;
  toggleBar(): void;
  toggleLog(): void;
  tuck(to: 'no' | 'tucked' | 'hidden', o: { side?: 'left' | 'right'; y?: number }): void;
  log(from: string, kind: string, text: string): void;
  claude(e: HookEvent): void;
  commands: Map<string, AgentCommand>;
}

class Bad extends Error {
  code: number;
  constructor(message: string, code = 400) { super(message); this.code = code; }
}

export class Api {
  server: Server;
  private listeners = new Set<string>();
  private lastPoll = 0;
  private host: Host;
  private token: Buffer;

  constructor(host: Host, token: string) {
    this.host = host;
    this.token = Buffer.from(token);
    this.server = createServer((req, res) => void this.handle(req, res));
    this.server.requestTimeout = 0;
  }

  listen(port: number): Promise<number> {
    const tryPort = (p: number) => new Promise<number>((res, rej) => {
      const fail = (e: Error) => rej(e);
      this.server.once('error', fail);
      this.server.listen(p, '127.0.0.1', () => {
        this.server.off('error', fail);
        res((this.server.address() as { port: number }).port);
      });
    });
    return tryPort(port).catch(() => tryPort(0));
  }

  /** True while some agent is subscribed, or polled recently enough to count as listening. */
  get attended(): boolean { return this.listeners.size > 0 || Date.now() - this.lastPoll < 45_000; }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      // Browsers send Origin; agents do not. The Host check stops DNS rebinding.
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      if (req.headers.origin || (host !== '127.0.0.1' && host !== 'localhost')) throw new Bad('local agents only', 403);
      const given = Buffer.from(/^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '');
      if (given.length !== this.token.length || !timingSafeEqual(given, this.token)) throw new Bad('missing or wrong bearer token', 401);
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const body = req.method === 'POST' ? await readJson(req) : {};
      const out = await this.route(`${req.method} ${url.pathname}`, url, body, req, res, abort.signal);
      if (out !== undefined) send(res, 200, out);
    } catch (e) {
      const code = e instanceof Bad ? e.code : 500;
      send(res, code, { error: (e as Error).message });
    }
  }

  private async route(route: string, url: URL, b: any, req: IncomingMessage, res: ServerResponse, signal: AbortSignal): Promise<unknown> {
    const h = this.host;
    const from = (String(req.headers['x-agent-name'] ?? '').replace(/[^\x20-\x7e]/g, '').slice(0, 40)) || 'agent';
    const q = url.searchParams;
    switch (route) {
      case 'GET /v1/state': return h.state();
      case 'GET /v1/capabilities': return capabilities();
      case 'GET /v1/events': return this.stream(q, req, res);
      case 'GET /v1/inbox': {
        const types = q.get('types')?.split(',').filter(Boolean) ?? ['user.message', 'command.invoked'];
        const attends = types.includes('user.message');
        if (attends) this.lastPoll = Date.now();
        const after = q.has('after') ? Number(q.get('after')) : h.bus.last;
        const events = await h.bus.wait(after || 0, Math.min(60, Number(q.get('wait')) || 0) * 1000, types, signal);
        if (attends) this.lastPoll = Date.now();
        return { events, cursor: events.at(-1)?.id ?? after };
      }
      case 'POST /v1/say': {
        const text = str(b.text, 'text', 4000, b.append || b.done === true);
        if (b.emotion !== undefined) oneOf(b.emotion, Object.keys(EMOTIONS), 'emotion');
        if (b.animation !== undefined) oneOf(b.animation, Object.keys(ANIMATIONS), 'animation');
        return { id: h.say({ text, id: opt(b.id), append: b.append === true, done: b.done, emotion: b.emotion, animation: b.animation, voice: b.voice, from }) };
      }
      case 'POST /v1/ask': {
        const choices = b.choices ?? [];
        if (!Array.isArray(choices) || choices.length > 4 || choices.some((c) => typeof c !== 'string' || !c || c.length > 60)) throw new Bad('choices must be up to 4 short strings');
        const input = b.input === true || choices.length === 0;
        const answer = await h.speech.ask(str(b.text, 'text', 600), { choices, input, timeoutMs: num(b.timeout ?? 120, 'timeout', 1, 600) * 1000, from, signal });
        return { answer };
      }
      case 'POST /v1/animate': {
        const times = num(b.times ?? 1, 'times', 0, 1000);
        if (b.name !== undefined) {
          oneOf(b.name, Object.keys(ANIMATIONS), 'name');
          h.animate(ANIMATIONS[b.name], { name: b.name, times });
        } else {
          h.animate(check(() => parseAnimation(b)), { times: b.loop ? 0 : times });
        }
        return { ok: true };
      }
      case 'POST /v1/pose': h.pose(check(() => parsePose(b.pose)), num(b.ms ?? 3000, 'ms', 0, 600_000)); return { ok: true };
      case 'POST /v1/stop': h.stop(); return { ok: true };
      case 'POST /v1/emotion': h.emotion(oneOf(b.name, Object.keys(EMOTIONS), 'name'), num(b.ms ?? 8000, 'ms', 0, 600_000)); return { ok: true };
      case 'POST /v1/status': h.status(oneOf(b.status, STATUSES, 'status') as Status); return { ok: true };
      case 'POST /v1/move': h.move(num(b.x, 'x', 0, 1), b.y === undefined ? undefined : num(b.y, 'y', 0, 1)); return { ok: true };
      case 'POST /v1/care':
        if (!h.care(str(b.action, 'action', 40))) throw new Bad(`action must be one of ${CARE_ACTIONS.join(', ')}, or a verb from GET /v1/state`);
        return h.state();
      case 'GET /v1/search': return { results: (await h.search(q.get('q') ?? '')).map(({ id, title, subtitle, action }) => ({ id, title, subtitle, type: action.type })) };
      case 'POST /v1/run': return h.run(str(b.id, 'id', 2000), from, signal);
      case 'POST /v1/tuck':
        h.tuck(oneOf(b.to ?? 'tucked', ['no', 'tucked', 'hidden'], 'to') as 'no', {
          side: b.side === undefined ? undefined : oneOf(b.side, ['left', 'right'], 'side') as 'left',
          y: b.y === undefined ? undefined : num(b.y, 'y', 0, 1),
        });
        return { ok: true };
      case 'POST /v1/stream': h.toggleLog(); return { ok: true };
      case 'POST /v1/log': h.log(from, oneOf(b.kind ?? 'thought', ['thought', 'said', 'did', 'error', 'note'], 'kind'), str(b.text, 'text', 4000)); return { ok: true };
      case 'POST /v1/claude':
        h.claude({ event: str(b.event, 'event', 60), session: str(b.session, 'session', 100), cwd: opt(b.cwd), transcript: opt(b.transcript), tool: opt(b.tool), notice: opt(b.notice), at: typeof b.at === 'number' ? b.at : undefined });
        return { ok: true };
      case 'POST /v1/bar': h.toggleBar(); return { ok: true };
      case 'GET /v1/commands': return { commands: [...h.commands.values()] };
      case 'POST /v1/commands': {
        if (h.commands.size >= 200) throw new Bad('too many commands');
        const id = str(b.id, 'id', 80);
        const keyword = opt(b.keyword)?.slice(0, 20);
        if (keyword && /\s/.test(keyword)) throw new Bad('keyword must be one word');
        h.commands.set(id, { id, title: str(b.title, 'title', 80), subtitle: opt(b.subtitle)?.slice(0, 120), keyword, glyph: opt(b.glyph)?.slice(0, 4), agent: from });
        return { ok: true };
      }
    }
    if (route.startsWith('DELETE /v1/commands/')) return { removed: h.commands.delete(decodeURIComponent(url.pathname.slice('/v1/commands/'.length))) };
    throw new Bad('no such endpoint; see GET /v1/capabilities', 404);
  }

  private stream(q: URLSearchParams, req: IncomingMessage, res: ServerResponse): undefined {
    const types = q.get('types')?.split(',').filter(Boolean);
    const key = `${Date.now()}-${Math.random()}`;
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    const write = (e: { id: number; type: string }) => {
      if (!types || types.includes(e.type)) res.write(`id: ${e.id}\nevent: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
    };
    const since = Number(req.headers['last-event-id'] ?? q.get('after') ?? NaN);
    res.write(': hello\n\n');
    if (Number.isFinite(since)) this.host.bus.after(since).forEach(write);
    const off = this.host.bus.subscribe(write);
    const beat = setInterval(() => res.write(': beat\n\n'), 15_000);
    if (!types || types.includes('user.message')) this.listeners.add(key);
    res.on('close', () => { off(); clearInterval(beat); this.listeners.delete(key); });
  }
}

export function capabilities() {
  return {
    animations: Object.fromEntries(Object.entries(ANIMATIONS).map(([n, a]) => [n, { ms: a.keyframes.at(-1)!.t, loop: !!a.loop }])),
    emotions: Object.keys(EMOTIONS),
    statuses: STATUSES,
    props: PROPS,
    joints: Object.fromEntries(Object.entries(JOINTS).map(([n, [min, max, rest, about]]) => [n, { min, max, rest, about }])),
    care: CARE_ACTIONS,
    events: ['user.message', 'command.invoked', 'user.petted', 'user.dragged', 'bar.opened', 'bar.closed', 'listening.started', 'listening.ended', 'launcher.ran', 'care', 'mood.changed', 'stage.changed', 'character.changed', 'rampage.started', 'rampage.ended', 'slept', 'woke'],
    endpoints: ['GET /v1/state', 'GET /v1/capabilities', 'GET /v1/events', 'GET /v1/inbox', 'POST /v1/say', 'POST /v1/ask', 'POST /v1/animate', 'POST /v1/pose', 'POST /v1/stop', 'POST /v1/emotion', 'POST /v1/status', 'POST /v1/move', 'POST /v1/care', 'GET /v1/search', 'POST /v1/run', 'POST /v1/bar', 'POST /v1/log', 'POST /v1/stream', 'POST /v1/tuck', 'GET|POST /v1/commands', 'DELETE /v1/commands/:id'],
  };
}

async function readJson(req: IncomingMessage): Promise<any> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 256 * 1024) throw new Bad('body too large', 413);
    parts.push(c);
  }
  if (!size) return {};
  let v: unknown;
  try { v = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Bad('body is not JSON'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Bad('body must be a JSON object');
  return v;
}

function send(res: ServerResponse, code: number, body: unknown): void {
  if (res.headersSent || res.destroyed) return;
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function check<T>(fn: () => T): T { try { return fn(); } catch (e) { throw new Bad((e as Error).message); } }
function opt(v: unknown): string | undefined { return typeof v === 'string' && v ? v : undefined; }
function str(v: unknown, name: string, max: number, allowEmpty = false): string {
  if (typeof v !== 'string' && !(allowEmpty && v === undefined)) throw new Bad(`${name} must be a string`);
  const s = (v as string) ?? '';
  if (!s && !allowEmpty) throw new Bad(`${name} must not be empty`);
  if (s.length > max) throw new Bad(`${name} is longer than ${max} characters`);
  return s;
}
function num(v: unknown, name: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Bad(`${name} must be a number`);
  return Math.max(min, Math.min(max, v));
}
function oneOf(v: unknown, list: readonly string[], name: string): string {
  if (typeof v !== 'string' || !list.includes(v)) throw new Bad(`${name} must be one of ${list.join(', ')}`);
  return v;
}
