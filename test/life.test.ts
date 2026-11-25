import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, care, mood, newLife, stage } from '../src/main/life.ts';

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
  advance(l, 4 * H, 4 * H);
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
  assert.equal(care(l, 'water', 0).animation, 'shake');
});

test('grows through stages', () => {
  const l = newLife(0);
  assert.equal(stage(l), 0);
  l.growth = 80;
  assert.equal(stage(l), 2);
  l.growth = 9999;
  assert.equal(stage(l), 3);
});
