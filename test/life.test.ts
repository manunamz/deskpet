import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, bulk, care, mood, RAMPAGE, newLife, stage } from '../src/main/life.ts';

const H = 3600_000;

test('needs fall over time but never past the floor', () => {
  const l = newLife(0);
  advance(l, 2 * H);
  assert.equal(l.water, 60);
  advance(l, 1000 * H);
  assert.equal(l.water, 8);
  assert.equal(mood(l), 'wilting');
});

test('a clock that jumps backwards changes nothing', () => {
  const l = newLife(10 * H);
  advance(l, 2 * H);
  assert.equal(l.water, 80);
});

test('time away counts at a quarter', () => {
  const l = newLife(0);
  advance(l, 4 * H, { away: true });
  assert.equal(l.water, 70);
});

test('spamming care does not farm growth', () => {
  const l = newLife(0);
  for (let i = 0; i < 50; i++) care(l, 'play', H);
  assert.equal(l.growth, 1);
});

test('overwatering is refused', () => {
  const l = newLife(0);
  l.water = 100;
  assert.equal(care(l, 'water', 0), 'full');
});

test('grows through stages', () => {
  const l = newLife(0);
  assert.equal(stage(l), 0);
  l.growth = 80;
  assert.equal(stage(l), 2);
  l.growth = 9999;
  assert.equal(stage(l), 3);
});

test('a neglected temper heats up and care cools it', () => {
  const l = newLife(0);
  for (let h = 1; h <= 10; h++) advance(l, h * H, { temper: true });
  assert.ok(l.heat > RAMPAGE);
  assert.ok(bulk(l, 5) > 2);
  for (const a of ['water', 'water', 'sun', 'sun', 'play', 'play'] as const) care(l, a, 10 * H);
  assert.ok(l.heat < 15);
  assert.equal(bulk(l, 5), 1);
});

test('kept happy, it stays small; everyone else never heats', () => {
  const l = newLife(0);
  for (let h = 1; h <= 24; h++) {
    advance(l, h * H, { temper: true });
    for (const a of ['water', 'sun', 'play'] as const) care(l, a, h * H);
  }
  assert.equal(l.heat, 0);
  const mild = newLife(0);
  advance(mild, 50 * H);
  assert.equal(mild.heat, 0);
});

test('it cannot start a rampage while the app is closed', () => {
  const l = newLife(0);
  advance(l, 900 * H, { away: true, temper: true });
  assert.ok(l.heat > 0 && l.heat < RAMPAGE);
});
