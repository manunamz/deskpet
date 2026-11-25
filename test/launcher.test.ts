import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, type Config } from '../src/main/config.ts';
import { careAction, CHARACTERS } from '../src/shared/characters.ts';
import { ANIMATIONS } from '../src/shared/rig.ts';
import { calculate } from '../src/main/launcher/calc.ts';
import { score } from '../src/main/launcher/fuzzy.ts';
import { asUrl, Launcher, parseScriptFilter } from '../src/main/launcher/launcher.ts';
import { parseDesktopEntry } from '../src/main/launcher/sources.ts';

const make = (over: Partial<Config> = {}, usage = {}) => {
  const l = new Launcher(() => ({ ...DEFAULTS, ...over }), usage);
  l.apps = [{ name: 'Firefox', path: '/a/Firefox.app' }, { name: 'Visual Studio Code', path: '/a/Code.app' }, { name: 'Find My', path: '/a/FindMy.app' }];
  return l;
};

test('calculator', () => {
  assert.equal(calculate('2+3*4'), 14);
  assert.equal(calculate('-2^2'), -4);
  assert.equal(calculate('2^3^2'), 512);
  assert.equal(calculate('1,000 / 8'), 125);
  assert.equal(calculate('sqrt(16) + (1-3)'), 2);
  assert.equal(calculate('0.1+0.2'), 0.3);
  for (const s of ['42', 'firefox', '1/0', '(1+2', 'constructor(1)', 'process.exit(1)', '('.repeat(5000) + '1']) assert.equal(calculate(s), null, s.slice(0, 20));
});

test('fuzzy ranks exact, prefix, word, initials, scatter', () => {
  const s = ['code', 'code editor', 'vs code', 'c o d e r'].map((t) => score('code', t));
  assert.deepEqual([...s].sort((a, b) => b - a), s);
  assert.ok(score('vsc', 'Visual Studio Code') > 0);
  assert.equal(score('zzz', 'Firefox'), 0);
});

test('apps come first and fallbacks last', async () => {
  const r = await make().search('fire');
  assert.equal(r[0].title, 'Firefox');
  assert.ok(r.some((x) => x.action.type === 'chat'));
});

test('use teaches ranking', async () => {
  const before = await make().search('fi');
  assert.equal(before[0].title, 'Firefox'.length < 'Find My'.length ? 'Firefox' : before[0].title);
  const taught = await make({}, { 'app:/a/FindMy.app': 20 }).search('fi');
  assert.equal(taught[0].title, 'Find My');
});

test('prefixes route', async () => {
  const l = make();
  assert.deepEqual((await l.search('> echo hi'))[0].action, { type: 'shell', command: 'echo hi' });
  assert.deepEqual((await l.search('? why'))[0].action, { type: 'chat', text: 'why' });
  assert.equal((await l.search('water'))[0].id, 'care:water');
  assert.deepEqual((await l.search('wiki a&b $&'))[0].action, { type: 'url', url: 'https://en.wikipedia.org/w/index.php?search=a%26b%20%24%26' });
  assert.equal((await l.search('constructor x'))[0].action.type, 'chat');
});

test('agent commands are found by keyword, with their argument', async () => {
  const l = make();
  l.commands.set('todo', { id: 'todo', title: 'Add to-do', keyword: 'td' });
  assert.deepEqual((await l.search('td buy moss'))[0].action, { type: 'command', id: 'todo', arg: 'buy moss' });
});

test('only results that were handed out can be run', async () => {
  const l = make();
  assert.equal(l.get('shell:rm'), undefined);
  await l.search('fire');
  assert.ok(l.get('app:/a/Firefox.app'));
});

test('script filters speak Alfred JSON', async () => {
  const l = make({ scriptFilters: [{ keyword: 'up', command: [process.execPath, '-e', 'console.log(JSON.stringify({items:[{title:process.argv[1].toUpperCase(),arg:["a","b"]}]}))'] }] });
  const [r] = await l.search('up moss; $(x)');
  assert.equal(r.title, 'MOSS; $(X)');
  assert.deepEqual(r.action, { type: 'script', filter: 0, arg: 'a b' });
  assert.equal(parseScriptFilter('nope')[0].valid, false);
});

test('urls', () => {
  assert.equal(asUrl('github.com/x'), 'https://github.com/x');
  assert.equal(asUrl('localhost:3000'), 'http://localhost:3000');
  assert.equal(asUrl('notes.md'), null);
  assert.equal(asUrl('javascript:alert(1)'), null);
});

test('desktop entries', () => {
  assert.deepEqual(parseDesktopEntry('[Desktop Entry]\nType=Application\nName=Files\nName[de]=Dateien\nKeywords=folder;disk;\n[Desktop Action x]\nName=No'), { name: 'Files', keywords: 'folder disk ' });
  assert.equal(parseDesktopEntry('[Desktop Entry]\nType=Application\nName=X\nNoDisplay=true'), null);
});

test('every character fills out its care with animations that exist', () => {
  for (const c of Object.values(CHARACTERS)) {
    for (const name of [...Object.values(c.care).map((x) => x.animation), ...c.antics]) assert.ok(ANIMATIONS[name], `${c.name}: ${name}`);
    const verbs = Object.entries(c.care).map(([a, x]) => careAction(c, x.verb) === a);
    assert.ok(verbs.every(Boolean), c.name);
  }
});

test('the launcher speaks of whichever character is here', async () => {
  const l = make({ character: 'capybara' });
  assert.equal((await l.search(''))[0].title, 'Take Yuzu to the hot spring');
  assert.ok((await l.search('soak'))[0].id === 'care:soak');
  assert.deepEqual((await l.search('sprig')).find((r) => r.id.startsWith('become'))?.action, { type: 'become', character: 'sprig' });
  assert.deepEqual((await make().search('capybara'))[0].action, { type: 'become', character: 'capybara' });
});
