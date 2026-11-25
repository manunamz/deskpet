import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULTS, Store } from '../src/main/config.ts';
import { wav, words } from '../src/main/ears.ts';
import { Launcher } from '../src/main/launcher/launcher.ts';
import { sayable, speakers } from '../src/main/voice.ts';
import { CHARACTERS } from '../src/shared/characters.ts';

test('sound is off unless it is plainly on', () => {
  assert.equal(DEFAULTS.voice, false);
  assert.equal(DEFAULTS.listen, false);
  const dir = mkdtempSync(join(tmpdir(), 'c-'));
  const load = (v: unknown) => { writeFileSync(join(dir, 'config.json'), JSON.stringify({ voice: v, listen: v })); return new Store(dir).loadConfig().config; };
  for (const v of ['true', 1, null, {}]) assert.deepEqual([load(v).voice, load(v).listen], [false, false]);
  assert.deepEqual([load(true).voice, load(true).listen], [true, true]);
});

test('the launcher offers no way to switch sound on', async () => {
  const l = new Launcher(() => DEFAULTS, {});
  for (const q of ['voice', 'toggle voice', 'listen', 'microphone', 'speak']) {
    assert.ok(!(await l.search(q)).some((r) => r.action.type === 'pet' && /voice|listen/.test(r.action.name)), q);
  }
});

test('every character has a voice of its own', () => {
  const names = Object.values(CHARACTERS).map((c) => c.voice.mac[0]);
  assert.equal(new Set(names).size, names.length);
});

test('what is said is words, and never an argument', () => {
  assert.equal(sayable('**Hi** [[slnc 9999]] 🐉 see https://x.test/a\n```js\ncode```'), 'Hi slnc 9999 see a link');
  const [first, plain] = speakers(CHARACTERS.cat.voice, 'darwin');
  assert.deepEqual(first, ['say', ['-v', 'Moira', '-r', '160', '-f', '-']]);
  assert.ok(!plain[1].includes('-v'));
});

test('noise is not speech', () => {
  assert.equal(words(' [BLANK_AUDIO]\n'), '');
  assert.equal(words('(wind blowing) ♪'), '');
  assert.equal(words('\n Hello there.\n [coughs] How are you?'), 'Hello there. How are you?');
  assert.equal(wav(Buffer.alloc(10)).length, 54);
});
