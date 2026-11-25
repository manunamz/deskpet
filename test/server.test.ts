import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { Bus } from '../src/main/bus.ts';
import { Speech } from '../src/main/speech.ts';
import { Api, type Host } from '../src/main/server.ts';

const calls: unknown[][] = [];
const bus = new Bus();
let shown: any = null;
const speech = new Speech((b) => { shown = b; });
const rec = (name: string) => (...a: unknown[]) => { calls.push([name, ...a]); };
const host: Host = {
  bus, speech, commands: new Map(),
  state: () => ({ mood: 'happy' }),
  say: (o) => { calls.push(['say', o]); return speech.say(o.text, o); },
  animate: rec('animate'), stop: rec('stop'), pose: rec('pose'), emotion: rec('emotion'), status: rec('status'),
  move: rec('move'), care: (w) => w === 'soak', toggleBar: rec('bar'), toggleLog: rec('stream'), tuck: rec('tuck'), log: rec('log'), claude: rec('claude'),
  search: async () => [], run: async () => ({ ran: false, reason: 'declined' }),
};
const api = new Api(host, 'secret');
const port = await api.listen(0);
after(() => { api.server.close(); api.server.closeAllConnections(); speech.dismiss(); speech.dismiss(); });

const hit = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const r = await fetch(`http://127.0.0.1:${port}/v1${path}`, { method, headers: { authorization: 'Bearer secret', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  return { code: r.status, json: await r.json() as any };
};

test('turns away wrong tokens, browsers and rebound hosts', async () => {
  assert.equal((await hit('GET', '/state', undefined, { authorization: 'Bearer nope' })).code, 401);
  assert.equal((await hit('GET', '/state', undefined, { origin: 'https://evil.test' })).code, 403);
  const code = await new Promise((res) => request({ port, host: '127.0.0.1', path: '/v1/state', headers: { host: 'evil.test', authorization: 'Bearer secret' } }, (r) => { r.resume(); res(r.statusCode); }).end());
  assert.equal(code, 403);
  assert.equal((await hit('GET', '/state')).code, 200);
});

test('bad input gets a 400 that says why', async () => {
  for (const [path, body, why] of [
    ['/animate', { name: 'moonwalk' }, /one of wave/], ['/animate', { name: 'constructor' }, /one of/], ['/animate', { keyframes: [] }, /non-empty/],
    ['/say', {}, /text/], ['/say', '{', /not JSON/], ['/say', '[]', /object/], ['/move', { x: 'left' }, /number/], ['/status', { status: 'x' }, /idle/],
  ] as const) {
    const r = await hit('POST', path, body);
    assert.equal(r.code, 400, path);
    assert.match(r.json.error, why);
  }
  assert.equal((await hit('GET', '/nope')).code, 404);
});

test('care takes the words the host knows', async () => {
  assert.equal((await hit('POST', '/care', { action: 'soak' })).code, 200);
  assert.match((await hit('POST', '/care', { action: 'flambé' })).json.error, /water, sun/);
});

test('say streams into one bubble', async () => {
  const { json } = await hit('POST', '/say', { text: 'Hel', done: false });
  await hit('POST', '/say', { id: json.id, text: 'lo', append: true, done: true });
  assert.equal(shown.text, 'Hello');
  speech.dismiss();
});

test('ask resolves with the answer, and withdraws when the agent hangs up', async () => {
  const pending = hit('POST', '/ask', { text: 'Tea?', choices: ['Yes', 'No'] });
  while (!shown) await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(shown.choices, ['Yes', 'No']);
  speech.answer(shown.id, 'Yes');
  assert.equal((await pending).json.answer, 'Yes');

  const gone = new AbortController();
  fetch(`http://127.0.0.1:${port}/v1/ask`, { method: 'POST', signal: gone.signal, headers: { authorization: 'Bearer secret' }, body: '{"text":"Still there?"}' }).catch(() => {});
  while (!shown) await new Promise((r) => setTimeout(r, 5));
  gone.abort();
  while (shown) await new Promise((r) => setTimeout(r, 5));
});

test('inbox long-polls and resumes from its cursor', async () => {
  const waiting = hit('GET', '/inbox?wait=5');
  await new Promise((r) => setTimeout(r, 50));
  bus.emit('user.petted');
  bus.emit('user.message', { text: 'hi' });
  const first = (await waiting).json;
  assert.deepEqual(first.events.map((e: any) => e.type), ['user.message']);
  bus.emit('user.message', { text: 'while you were busy' });
  const second = (await hit('GET', `/inbox?after=${first.cursor}`)).json;
  assert.equal(second.events[0].data.text, 'while you were busy');
  assert.equal(api.attended, true);
});

test('events stream and replay', async () => {
  const from = bus.last;
  bus.emit('care', { action: 'water' });
  const gone = new AbortController();
  const r = await fetch(`http://127.0.0.1:${port}/v1/events?after=${from}`, { headers: { authorization: 'Bearer secret' }, signal: gone.signal });
  const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let seen = '';
  bus.emit('woke');
  while (!seen.includes('event: woke')) seen += (await reader.read()).value;
  assert.match(seen, /event: care/);
  gone.abort();
});

test('commands register and unregister', async () => {
  await hit('POST', '/commands', { id: 'a/b', title: 'Do it', keyword: 'do' }, { 'x-agent-name': 'tester' });
  assert.equal(host.commands.get('a/b')?.agent, 'tester');
  assert.equal((await hit('DELETE', '/commands/a%2Fb')).json.removed, true);
});
