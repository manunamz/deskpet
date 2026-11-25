import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore plain module
import { edit } from '../bin/hooks.mjs';

const mine = { model: 'x', hooks: { Stop: [{ matcher: '', hooks: [{ type: 'command', command: 'theirs' }] }] } };

test('on twice is on once, off restores, and other hooks are untouched', () => {
  const on = edit(mine, true, '/a/deskpet/bin/hook.mjs', 'node');
  assert.equal(on.hooks.Stop.length, 2);
  assert.deepEqual(on.hooks.Stop[0], mine.hooks.Stop[0]);
  assert.ok(on.hooks.PreToolUse[0].hooks.every((h: any) => h.async === true));
  assert.deepEqual(edit(on, true, '/a/deskpet/bin/hook.mjs', 'node'), on);
  assert.deepEqual(edit(on, false), mine);
  assert.deepEqual(edit(edit({}, true), false), {});
});
