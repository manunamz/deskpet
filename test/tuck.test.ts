import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/main/config.ts';
import { atSide, spotNear } from '../src/main/edge.ts';
import { Launcher } from '../src/main/launcher/launcher.ts';
import { Speech, type Bubble } from '../src/main/speech.ts';

const AREA = { x: 100, y: 25, width: 1000, height: 800 };

test('a tail goes anywhere along either side, and never off it', () => {
  assert.deepEqual(spotNear({ x: 900, y: 333 }, AREA), { side: 'right', x: 1100, y: 333 });
  assert.deepEqual(spotNear({ x: 200, y: 333 }, AREA), { side: 'left', x: 100, y: 333 });
  assert.equal(spotNear({ x: 900, y: -50 }, AREA).y, 73);
  assert.equal(spotNear({ x: 900, y: 5000 }, AREA).y, 777);
  assert.equal(spotNear({ x: 900, y: 333 }, AREA, 'left').x, 100);
});

test('only being pushed against a side counts', () => {
  assert.deepEqual([100, 104, 600, 1095, 1099].map((x) => atSide({ x, y: 50 }, AREA)), [true, false, false, false, true]);
});

test('tuck can be typed', async () => {
  const l = new Launcher(() => DEFAULTS, {});
  l.apps = [{ name: 'TickTick', path: '/a/TickTick.app' }];
  const first = async (q: string) => (await l.search(q))[0].action;
  assert.deepEqual(await first('tuck'), { type: 'pet', name: 'tuck' });
  assert.deepEqual(await first('tuck away'), { type: 'pet', name: 'tuck' });
  assert.deepEqual(await first('untuck'), { type: 'pet', name: 'untuck' });
  assert.deepEqual(await first('hide'), { type: 'pet', name: 'hide' });
});

test('what is said while away waits, and questions run out', async () => {
  let shown: Bubble | null = null, changes = 0;
  const s = new Speech((b) => { shown = b; }, 0.01);
  s.changed = () => { changes++; };
  s.say('already seen');
  s.pause(true);
  assert.equal(shown, null);
  assert.equal(s.waiting, 0);
  s.say('news', { id: 'n' });
  const asked = s.ask('Well?', { timeoutMs: 2000 });
  assert.equal(s.waiting, 2);
  assert.equal(shown, null);
  assert.equal(await asked, null);
  assert.equal(s.waiting, 1);
  assert.ok(changes >= 3);
  s.pause(false);
  assert.equal((shown as Bubble | null)?.text, 'news');
});

test('a question being asked is kept for the return', () => {
  let shown: Bubble | null = null;
  const s = new Speech((b) => { shown = b; });
  void s.ask('Well?', { timeoutMs: 50, choices: ['Yes'] });
  s.pause(true);
  assert.equal(s.waiting, 1);
  s.pause(false);
  assert.equal((shown as Bubble | null)?.text, 'Well?');
  s.dismiss();
});
