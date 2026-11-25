import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULTS, Store } from '../src/main/config.ts';
import { wav, words } from '../src/main/ears.ts';
import { Launcher } from '../src/main/launcher/launcher.ts';
import { NaturalVoice, blendOf } from '../src/main/natural.ts';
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
  const blends = Object.values(CHARACTERS).map((c) => JSON.stringify(c.voice.natural!.blend));
  assert.equal(new Set(blends).size, blends.length);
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

test('a voice name says which kind it is', () => {
  assert.deepEqual(blendOf('af_heart + bf_emma'), { af_heart: 1, bf_emma: 1 });
  assert.equal(blendOf('Zarvox'), null);
  assert.equal(blendOf('Reed (English (US))'), null);
});

/** A stand-in for Kokoro: the "python" is a node script that speaks the same protocol. */
function stand(body: string) {
  const dir = mkdtempSync(join(tmpdir(), 'kokoro-'));
  mkdirSync(join(dir, 'venv/bin'), { recursive: true });
  for (const f of ['kokoro-v1.0.onnx', 'voices-v1.0.bin', 'kokoro.py']) writeFileSync(join(dir, f), '');
  const exe = (name: string, text: string) => { const p = join(dir, name); writeFileSync(p, text); chmodSync(p, 0o755); return p; };
  exe('venv/bin/python', `#!${process.execPath}\nconst fs = require('fs'), folder = process.argv[process.argv.length - 1];const tell = (o) => console.log(JSON.stringify(o));\nrequire('readline').createInterface({ input: process.stdin }).on('line', (l) => { const j = JSON.parse(l); if (j.text) { ${body} } });`);
  const player = exe('player', `#!/bin/sh\necho "$1" >> "${dir}/played"\n`);
  return { dir, voice: new NaturalVoice(dir, join(dir, 'kokoro.py'), ['/nonexistent-player', player]), played: () => existsSync(join(dir, 'played')) ? readFileSync(join(dir, 'played'), 'utf8').trim().split('\n') : [] };
}
const say = (v: NaturalVoice) => new Promise<boolean>((r) => v.speak('Hi. There.', { blend: { af_heart: 1 } }, r));

test('natural speech plays in order and leaves no recording', async () => {
  const s = stand('for (const n of [0, 1]) { const f = folder + "/" + j.id + "-" + n + ".wav"; fs.writeFileSync(f, ""); tell({ id: j.id, file: f }); } tell({ id: j.id, end: true });');
  assert.equal(await say(s.voice), true);
  assert.deepEqual(s.played().map((f) => f.slice(-7)), ['1-0.wav', '1-1.wav']);
  assert.ok(s.played().every((f) => !existsSync(f)));
  s.voice.close();
});

test('when natural speech fails, another voice gets its turn', async () => {
  for (const body of ['tell({ id: j.id, error: "no" });', 'process.exit(1);']) {
    const s = stand(body);
    assert.equal(await say(s.voice), false);
    s.voice.close();
  }
  assert.equal(new NaturalVoice('/nowhere', '/nowhere').installed, false);
});

test('a hushed pet says nothing more', async () => {
  const s = stand('setTimeout(() => { const f = folder + "/a.wav"; fs.writeFileSync(f, ""); tell({ id: j.id, file: f }); tell({ id: j.id, end: true }); }, 150);');
  let done = false;
  s.voice.speak('Hi', { blend: { af_heart: 1 } }, () => { done = true; }).kill();
  await new Promise((r) => setTimeout(r, 600));
  assert.equal(done, false);
  assert.deepEqual(s.played(), []);
  s.voice.close();
});
