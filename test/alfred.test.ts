import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Alfred, escape, expand, parseRows } from '../src/main/alfred/alfred.ts';
import { parsePlist } from '../src/main/alfred/plist.ts';
import { DEFAULTS } from '../src/main/config.ts';
import { Launcher } from '../src/main/launcher/launcher.ts';

const xml = (v: any): string => Array.isArray(v) ? `<array>${v.map(xml).join('')}</array>`
  : typeof v === 'object' ? `<dict>${Object.entries(v).map(([k, x]) => `<key>${k}</key>${xml(x)}`).join('')}</dict>`
  : typeof v === 'boolean' ? `<${v}/>` : typeof v === 'number' ? `<integer>${v}</integer>`
  : `<string>${String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</string>`;
const plist = (v: any) => `<?xml version="1.0"?><!DOCTYPE plist><plist version="1.0">${xml(v)}</plist>`;
const o = (uid: string, type: string, config: any) => ({ uid, type: `alfred.workflow.${type}`, config });

const prefs = mkdtempSync(join(tmpdir(), 'alfred-'));
let n = 0;
const install = (objects: any[], connections: Record<string, any[]>, extra: any = {}) => {
  const dir = join(prefs, 'workflows', `user.${++n}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'info.plist'), plist({ name: `W${n}`, bundleid: `test.w${n}`, objects, connections, ...extra }));
  return dir;
};
const to = (destinationuid: string, modifiers = 0, more = {}) => ({ destinationuid, modifiers, ...more });
const bash = (script: string, more = {}) => ({ type: 0, script, scriptargtype: 1, escaping: 102, ...more });

install([
  o('k', 'input.keyword', { keyword: '{var:kw}', text: 'Greet {query}', argumenttype: 0, withspace: true }),
  o('a', 'utility.argument', { argument: '{query}!', variables: { typed: '{query}' } }),
  o('s', 'action.script', bash('printf "%s|%s|%s" "$1" "$typed" "$colour"')),
  o('l', 'output.largetype', { largetypetext: '{query} {var:typed}' }),
  o('c', 'output.clipboard', { clipboardtext: '' }),
], { k: [to('a'), to('c', 1048576)], a: [to('s')], s: [to('l')] }, { variables: { kw: 'greet' }, userconfigurationconfig: [{ variable: 'colour', type: 'textfield', config: { default: 'green' } }] });

const fdir = install([
  o('f', 'input.scriptfilter', { keyword: 'up', title: 'Up', argumenttype: 1, withspace: true, ...bash('echo "{\\"variables\\":{\\"v\\":\\"1\\"},\\"items\\":[{\\"title\\":\\"$1\\",\\"arg\\":[\\"x\\",\\"y\\"],\\"icon\\":{\\"path\\":\\"i.png\\"}},{\\"title\\":\\"more\\",\\"valid\\":false,\\"autocomplete\\":\\"deep\\"},]}"') }),
  o('x', 'action.script', { type: 8, scriptfile: 'go.sh', script: '' }),
  o('q', 'output.notification', { title: 'Did', text: '' }),
], { f: [to('x')], x: [to('q')] });
writeFileSync(join(fdir, 'go.sh'), '#!/bin/sh\nprintf "%s/%s" "$1" "$v"\n');
chmodSync(join(fdir, 'go.sh'), 0o755);

install([o('k', 'input.keyword', { keyword: 'tune', text: 'Tune', argumenttype: 2 }), o('a', 'output.clipboard', { clipboardtext: 'half done' }), o('i', 'action.itunescommand', {})], { k: [to('a')], a: [to('i')] });
install([o('f', 'input.scriptfilter', { keyword: 'oldxml', argumenttype: 1, ...bash('echo "<items/>"') })], {});
install([o('k', 'input.keyword', { keyword: 'off', argumenttype: 2 })], {}, { disabled: true });
install([
  o('k', 'input.keyword', { keyword: 'cond', argumenttype: 1 }),
  o('c', 'utility.conditional', { conditions: [{ uid: 'yes', inputstring: '', matchmode: 0, matchstring: 'yes' }] }),
  o('y', 'output.largetype', { largetypetext: 'Y' }), o('n', 'output.largetype', { largetypetext: 'N' }),
], { k: [to('c')], c: [to('y', 0, { sourceoutputuid: 'yes' }), to('n', 0, { sourceoutputuid: 'other' })] });
install([o('k', 'input.keyword', { keyword: 'loop', argumenttype: 2 }), o('j', 'utility.junction', {})], { k: [to('j')], j: [to('j')] });
mkdirSync(join(prefs, 'preferences/features/websearch'), { recursive: true });
writeFileSync(join(prefs, 'preferences/features/websearch/prefs.plist'), plist({ customSites: { A: { enabled: true, keyword: 'npm', text: 'Search npm for {query}', url: 'https://npm.test/?q={query}' }, B: { enabled: false, keyword: 'no', url: 'x' } } }));
mkdirSync(join(prefs, 'snippets/Mine'), { recursive: true });
writeFileSync(join(prefs, 'snippets/Mine/a.json'), JSON.stringify({ alfredsnippet: { name: 'Address', keyword: ';addr', snippet: '1 Moss Lane' } }));
writeFileSync(join(prefs, 'snippets/Mine/b.json'), JSON.stringify({ alfredsnippet: { name: 'Today', keyword: ';d', snippet: '{date}' } }));

const alfred = new Alfred(prefs);
await alfred.load();
const l = new Launcher(() => DEFAULTS, {}, alfred);
const go = async (action: any) => {
  const said: string[] = [];
  assert.equal(action.type, 'workflow');
  await alfred.perform(action.job, { copy: (t) => { said.push(`copy ${t}`); }, say: (t) => { said.push(t); }, open: async (a) => { said.push(`open ${a.join(' ')}`); } });
  return said;
};

test('keyword to variables to script to output, and the cmd route', async () => {
  const [r] = await l.search('greet moss');
  assert.equal(r.title, 'Greet moss');
  assert.deepEqual(await go(r.action), ['moss!|moss|green moss']);
  assert.deepEqual(await go(r.alt), ['copy moss']);
});

test('a required argument is waited for', async () => {
  assert.deepEqual((await l.search('greet'))[0].action, { type: 'fill', query: 'greet ' });
});

test('hostile arguments stay arguments', async () => {
  const nasty = '$(echo pwned); `id` "x" \'y\'';
  const [r] = await l.search(`greet ${nasty}`);
  assert.deepEqual(await go(r.action), [`${nasty}!|${nasty}|green ${nasty}`]);
});

test('script filters list rows and run an external script with their variables', async () => {
  const [a, b] = await l.search('up hello');
  assert.equal(a.title, 'hello');
  assert.equal(a.iconOf, join(fdir, 'i.png'));
  assert.deepEqual(await go(a.action), ['Did\nx\ty/1']);
  assert.deepEqual(b.action, { type: 'fill', query: 'up deep' });
});

test('anything not understood goes to Alfred whole, never half run', async () => {
  assert.deepEqual((await l.search('tune'))[0].action, { type: 'alfred', query: 'tune' });
  assert.deepEqual((await l.search('oldxml a'))[0].action, { type: 'alfred', query: 'oldxml a' });
});

test('conditionals take one branch', async () => {
  assert.deepEqual(await go((await l.search('cond yes'))[0].action), ['Y']);
  assert.deepEqual(await go((await l.search('cond nah'))[0].action), ['N']);
});

test('loops end and disabled workflows stay quiet', async () => {
  assert.deepEqual(await go((await l.search('loop'))[0].action), []);
  assert.ok(!alfred.inputs.some((i) => i.keyword === 'off'));
});

test('a newer keystroke cancels an older filter', async () => {
  const input = alfred.inputs.find((i) => i.keyword === 'up')!;
  const [first, second] = await Promise.all([alfred.rows(input, 'a'), alfred.rows(input, 'ab')]);
  assert.equal(first, undefined);
  assert.equal(second?.[0].title, 'ab');
});

test('agents cannot make a script filter run by searching', async () => {
  assert.deepEqual((await l.search('up hello', 9, false))[0].action, { type: 'alfred', query: 'up hello' });
});

test('web searches and snippets come along', async () => {
  assert.deepEqual((await l.search('npm left pad'))[0].action, { type: 'url', url: 'https://npm.test/?q=left%20pad' });
  assert.deepEqual((await l.search(';addr'))[0].action, { type: 'copy', text: '1 Moss Lane' });
  assert.equal((await l.search('snip addr'))[0].title, 'Address');
  assert.ok(!alfred.snippets.some((s) => s.name === 'Today'));
});

test('half-typed keywords are offered, and it can be switched off', async () => {
  assert.ok((await l.search('gree')).some((r) => r.action.type === 'fill'));
  const off = new Launcher(() => ({ ...DEFAULTS, alfred: false }), {}, alfred);
  assert.ok(!(await off.search('greet moss')).some((r) => r.action.type === 'workflow'));
});

test('small pieces', () => {
  assert.equal(escape('a "b" $c `d` \\', 102), 'a \\"b\\" \\$c \\`d\\` \\\\');
  assert.equal(expand('{query} {var:a} {var:constructor}', '{var:a}', { a: '1' }), '{var:a} 1 ');
  assert.equal(parseRows('not json', '/'), null);
  assert.deepEqual(parsePlist('<plist><dict><key>a</key><array><string>x &amp; &#65;</string><dict/><false/></array><key>n</key><integer>3</integer><key>e</key><string/></dict></plist>'), { a: ['x & A', {}, false], n: 3, e: '' });
});
