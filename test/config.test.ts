import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adopt, Store } from '../src/main/config.ts';

test('the old pets come along once, and are not overwritten after', () => {
  const from = mkdtempSync(join(tmpdir(), 'old-')), to = join(from, 'new');
  for (const f of ['config.json', 'life.json', 'life-dragon.json', 'token', 'connection.json', 'SingletonLock']) writeFileSync(join(from, f), 'old');
  adopt(from, to);
  assert.equal(readFileSync(join(to, 'life-dragon.json'), 'utf8'), 'old');
  assert.ok(existsSync(join(to, 'token')) && existsSync(from + '/life.json'));
  assert.ok(!existsSync(join(to, 'connection.json')) && !existsSync(join(to, 'SingletonLock')));
  writeFileSync(join(to, 'life.json'), 'new');
  adopt(from, to);
  assert.equal(readFileSync(join(to, 'life.json'), 'utf8'), 'new');
});

test('without the wisp there is no ghost, and whoever picked it gets Rivet', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ghost-'));
  writeFileSync(join(dir, 'config.json'), JSON.stringify({ character: 'ghost' }));
  const { config, error } = new Store(dir).loadConfig();
  assert.equal(error, undefined);
  assert.equal(config.character, 'robot');
});
