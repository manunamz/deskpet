// A dependency-free MCP server over stdio. Every tool is one HTTP call to the running pet.
import { createInterface } from 'node:readline';
import { call } from './client.mjs';

const S = { type: 'string' }, N = { type: 'number' }, B = { type: 'boolean' };
const tool = (name, description, properties, required, run) => ({ name, description, inputSchema: { type: 'object', properties, required }, run });
const post = (path) => (a, o) => call('POST', path, a, o);

let cursor;
export const TOOLS = [
  tool('pet_state', 'How the pet is: needs, mood, growth, position, what it is doing.', {}, [], (_a, o) => call('GET', '/state', undefined, o)),
  tool('pet_capabilities', 'Lists animations, emotions, props and joints with their ranges. Read before writing a custom animation.', {}, [], (_a, o) => call('GET', '/capabilities', undefined, o)),
  tool('pet_say', 'Speak in the bubble. Keep it short and plain. To stream, reuse an id with append:true and done:false, then finish with done:true.', { text: S, emotion: S, animation: S, voice: { ...B, description: 'false keeps this one silent. It cannot turn sound on; only the user can' }, id: S, append: B, done: B }, ['text'], post('/say')),
  tool('pet_ask', 'Ask the user and wait. With choices they get buttons; without, they type. Answer is null if they dismiss it.', { text: S, choices: { type: 'array', items: S, maxItems: 4 }, input: B, timeout: { ...N, description: 'seconds, default 120' } }, ['text'], post('/ask')),
  tool('pet_animate', 'Play a named animation, or your own keyframes: [{t: ms, pose: {joint: value}, prop?}].', { name: S, times: { ...N, description: '0 loops until stopped' }, keyframes: { type: 'array', items: { type: 'object' } }, loop: B }, [], post('/animate')),
  tool('pet_pose', 'Hold a pose for some milliseconds.', { pose: { type: 'object' }, ms: N }, ['pose'], post('/pose')),
  tool('pet_log', 'Add a line to the thought stream the user can unfurl: what you are thinking or doing. Quieter than pet_say.', { text: S, kind: { ...S, description: 'thought, said, did, error or note' } }, ['text'], post('/log')),
  tool('pet_stop', 'Stop the current animation and pose.', {}, [], (_a, o) => call('POST', '/stop', {}, o)),
  tool('pet_emotion', 'Set the facial expression.', { name: S, ms: N }, ['name'], post('/emotion')),
  tool('pet_status', 'Show what you are doing: idle, listening, thinking or working. Return it to idle when done.', { status: S }, ['status'], post('/status')),
  tool('pet_move', 'Walk to a place on screen; x and y run 0 to 1 from the top left.', { x: N, y: N }, ['x'], post('/move')),
  tool('pet_care', 'Care for the pet. Actions are water, sun, pet and play, or the verbs this character uses, listed under care in pet_state.', { action: S }, ['action'], post('/care')),
  tool('pet_wait_for_user', 'Wait up to a minute for the user to talk to the pet or run one of your commands. Call in a loop to act as the pet. Reply with pet_say.', { wait: { ...N, description: 'seconds, up to 60' } }, [], async (a, o) => {
    const r = await call('GET', `/inbox?wait=${a.wait ?? 50}${cursor === undefined ? '' : `&after=${cursor}`}`, undefined, o);
    cursor = r.cursor;
    return r;
  }),
  tool('launcher_search', 'Search apps, files and commands, with the same syntax the user types ("open foo" for files).', { q: S }, ['q'], (a, o) => call('GET', `/search?q=${encodeURIComponent(a.q)}`, undefined, o)),
  tool('launcher_run', 'Run a launcher_search result by id. The user is asked first unless they allowed it.', { id: S }, ['id'], post('/run')),
  tool('launcher_add_command', 'Add a command to the launcher. When chosen, pet_wait_for_user returns command.invoked with its id and argument.', { id: S, title: S, subtitle: S, keyword: S, glyph: S }, ['id', 'title'], post('/commands')),
  tool('launcher_remove_command', 'Remove one of your launcher commands.', { id: S }, ['id'], (a, o) => call('DELETE', `/commands/${encodeURIComponent(a.id)}`, undefined, o)),
];

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

export function serve(input = process.stdin, output = process.stdout) {
  const running = new Map();
  let name = 'mcp';
  const send = (m) => output.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  createInterface({ input }).on('line', async (line) => {
    let m;
    try { m = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'not JSON' } }); }
    if (m.method === 'notifications/cancelled') return running.get(m.params?.requestId)?.abort();
    if (m.id === undefined) return;
    if (m.method === 'initialize') {
      name = m.params?.clientInfo?.name ?? name;
      const asked = m.params?.protocolVersion;
      return send({ id: m.id, result: { protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'deskpet', version: '0.1.0' } } });
    }
    if (m.method === 'ping') return send({ id: m.id, result: {} });
    if (m.method === 'tools/list') return send({ id: m.id, result: { tools: TOOLS.map(({ run, ...t }) => t) } });
    if (m.method !== 'tools/call') return send({ id: m.id, error: { code: -32601, message: `unknown method ${m.method}` } });
    const t = TOOLS.find((x) => x.name === m.params?.name);
    if (!t) return send({ id: m.id, error: { code: -32602, message: 'unknown tool' } });
    const abort = new AbortController();
    running.set(m.id, abort);
    try {
      const out = await t.run(m.params.arguments ?? {}, { name, signal: abort.signal });
      send({ id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(out) }] } });
    } catch (e) {
      if (e.name !== 'AbortError') send({ id: m.id, result: { isError: true, content: [{ type: 'text', text: e.message }] } });
    } finally { running.delete(m.id); }
  });
}
