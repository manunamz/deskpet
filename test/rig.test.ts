import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMATIONS, parseAnimation, parseDirections, samplePose } from '../src/shared/rig.ts';

test('every built-in animation survives the validator agents go through', () => {
  for (const [name, a] of Object.entries(ANIMATIONS)) assert.doesNotThrow(() => parseAnimation(a), name);
});

test('joints are clamped and unknown joints named', () => {
  assert.equal(parseAnimation({ keyframes: [{ t: 0, pose: { armL: 9999 } }] }).keyframes[0].pose.armL, 170);
  assert.throws(() => parseAnimation({ keyframes: [{ t: 0, pose: { tail: 1 } }] }), /unknown joint "tail"/);
  assert.throws(() => parseAnimation({ keyframes: [{ t: 0, pose: { constructor: 1 } }] }), /unknown joint/);
  assert.throws(() => parseAnimation({ keyframes: [{ t: 5 }, { t: 5 }] }), /greater/);
});

test('sampling interpolates, ends, and loops', () => {
  const a = { keyframes: [{ t: 0, pose: {} }, { t: 100, pose: { armL: 100 } }] };
  assert.equal(samplePose(a, 50).pose.armL, 50);
  assert.equal(samplePose(a, 100).done, true);
  assert.equal(samplePose({ ...a, loop: true }, 150).pose.armL, 50);
  assert.equal(samplePose({ keyframes: [{ t: 0, pose: { armL: 10 } }] }, 0).pose.armL, 10);
});

test('stage directions come out of replies; other brackets stay', () => {
  assert.deepEqual(parseDirections('[wave] Hi [1] there [happy]'), { text: 'Hi [1] there', animation: 'wave', emotion: 'happy' });
});

test('invented directions are not read out', () => {
  assert.equal(parseDirections('[squint] You asked [sic] that. [sulks]').text, 'You asked [sic] that.');
});
