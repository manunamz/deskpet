#!/usr/bin/env node
import { call, connection } from './client.mjs';

const [cmd, ...args] = process.argv.slice(2);
const text = args.join(' ');
const show = (v) => console.log(JSON.stringify(v, null, 2));

const COMMANDS = {
  toggle: () => call('POST', '/bar', {}),
  tuck: () => {
    const side = args.find((a) => a === 'left' || a === 'right'), y = args.find((a) => /^[\d.]+$/.test(a));
    return call('POST', '/tuck', { to: 'tucked', ...(side ? { side } : {}), ...(y ? { y: Number(y) } : {}) });
  },
  untuck: () => call('POST', '/tuck', { to: 'no' }),
  hide: () => call('POST', '/tuck', { to: 'hidden' }),
  stream: () => call('POST', '/stream', {}),
  log: () => call('POST', '/log', { text }),
  state: async () => show(await call('GET', '/state')),
  capabilities: async () => show(await call('GET', '/capabilities')),
  say: () => call('POST', '/say', { text }),
  ask: async () => {
    const { answer } = await call('POST', '/ask', { text });
    if (answer === null) process.exitCode = 1; else console.log(answer);
  },
  animate: () => call('POST', '/animate', { name: args[0], times: Number(args[1] ?? 1) }),
  emotion: () => call('POST', '/emotion', { name: args[0] }),
  status: () => call('POST', '/status', { status: args[0] }),
  move: () => call('POST', '/move', { x: Number(args[0]), ...(args[1] ? { y: Number(args[1]) } : {}) }),
  care: () => call('POST', '/care', { action: args[0] }),
  search: async () => show((await call('GET', `/search?q=${encodeURIComponent(text)}`)).results),
  run: async () => show(await call('POST', '/run', { id: text })),
  post: async () => show(await call('POST', args[0], JSON.parse(args[1] ?? '{}'))),
  events: async () => {
    const { port, token } = connection();
    const res = await fetch(`http://127.0.0.1:${port}/v1/events`, { headers: { authorization: `Bearer ${token}` } });
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) process.stdout.write(chunk);
  },
  hooks: async () => {
    if (args[0] !== 'on' && args[0] !== 'off') throw new Error('hooks on|off [folder]');
    const { path, backup } = (await import('./hooks.mjs')).switchHooks(args[0] === 'on', args[1]);
    console.log(`Claude Code hooks ${args[0]} in ${path}${backup ? `\nThe file as it was: ${backup}` : ''}`);
  },
  voices: async () => {
    if (args[0] !== 'install') throw new Error('voices install');
    const { installVoices } = await import('./voices.mjs');
    console.log(`Natural voices are in ${await installVoices()}`);
  },
  mcp: async () => (await import('./mcp.mjs')).serve(),
};

if (!Object.hasOwn(COMMANDS, cmd ?? '')) {
  console.log(`deskpet <command>\n\n  toggle                  open or close the launcher (bind this to a key on Wayland)
  tuck [left|right] [y]   nap past the edge, tail showing; y is 0 (top) to 1
  untuck | hide           come back, or vanish altogether
  stream                  unfurl or roll up the thought stream
  log <text>              add a thought to it
  say <text>              speak
  ask <text>              ask, and print the answer
  animate <name> [times]  play an animation; 0 times loops
  emotion <name>          set the face
  status <status>         idle, listening, thinking or working
  move <x> [y]            go to a place on screen, 0 to 1
  care <action>           water, sun, pet or play, or this character's word
  search <query>          launcher results as JSON
  run <id>                run a launcher result (asks you first)
  post <path> <json>      any other endpoint
  state | capabilities | events
  hooks on|off [folder]   react to Claude Code: everywhere, or in one project
  voices install          fetch the natural voices (350 MB); does not turn sound on
  mcp                     MCP server on stdio`);
  process.exit(cmd ? 1 : 0);
}
try { await COMMANDS[cmd](); } catch (e) { console.error(e.message); process.exit(1); }
