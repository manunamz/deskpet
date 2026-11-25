import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseLine, Sessions } from '../src/main/sessions.ts';

const root = mkdtempSync(join(tmpdir(), 'claude-'));
mkdirSync(join(root, 'p'));
const log: string[] = [];
const make = () => new Sessions({ changed() {}, entry: (_i, e) => { log.push(`${e.kind}: ${e.text}`); }, needs: (n, a) => { log.push(`needs ${n} ${a}`); }, finished: (n) => { log.push(`done ${n}`); } }, [root]);
const line = (type: string, content: unknown, more = {}) => JSON.stringify({ type, message: { content }, timestamp: '2026-11-25T00:00:00Z', ...more }) + '\n';
const base = { session: 's1', cwd: '/x/fidr' };
// Each Sessions polls on an interval; the tests drive poll() themselves.
const done = (s: Sessions) => clearInterval((s as any).timer);

test('follows a turn, and a late hook cannot undo its end', async () => {
  const s = make();
  log.length = 0;
  await s.hook({ ...base, event: 'UserPromptSubmit', at: 1 });
  assert.equal(s.activity, 'thinking');
  await s.hook({ ...base, event: 'PreToolUse', tool: 'Bash', at: 2 });
  assert.equal(s.activity, 'working');
  await s.hook({ ...base, event: 'Notification', notice: 'permission_prompt', at: 3 });
  await s.hook({ ...base, event: 'Notification', notice: 'permission_prompt', at: 4 });
  assert.equal(s.activity, 'needs');
  await s.hook({ ...base, event: 'Stop', at: 6 });
  await s.hook({ ...base, event: 'PostToolUse', at: 5 });
  assert.equal(s.activity, 'idle');
  assert.deepEqual(log, ['needs fidr true', 'done fidr']);
  await s.hook({ ...base, event: 'SessionEnd', at: 7 });
  assert.equal(s.all.size, 0);
  done(s);
});

test('several sessions: needing you outranks working', async () => {
  const s = make();
  await s.hook({ event: 'PreToolUse', session: 'a', tool: 'Edit' });
  await s.hook({ event: 'PreToolUse', session: 'b', tool: 'AskUserQuestion' });
  assert.equal(s.activity, 'needs');
  done(s);
});

test('tails the transcript a line at a time, and notices an interrupt', async () => {
  const s = make();
  const path = join(root, 'p', 't.jsonl');
  writeFileSync(path, line('user', 'fix it'));
  await s.hook({ ...base, event: 'UserPromptSubmit', transcript: path });
  log.length = 0;
  await s.poll();
  const next = line('assistant', [{ type: 'thinking', thinking: 'hm… é' }, { type: 'tool_use', name: 'Bash', input: { description: 'Run tests', command: 'secret' } }]);
  appendFileSync(path, Buffer.from(next).subarray(0, 60));
  await s.poll();
  appendFileSync(path, Buffer.from(next).subarray(60));
  await s.poll();
  assert.deepEqual(log, ['you: fix it', 'thought: hm… é', 'did: Bash: Run tests']);
  appendFileSync(path, line('user', [{ type: 'text', text: '[Request interrupted by user]' }]));
  await s.poll();
  assert.equal(s.activity, 'idle');
  done(s);
});

test('will not read anything but a transcript', async () => {
  const s = make();
  const outside = join(mkdtempSync(join(tmpdir(), 'o-')), 'x.jsonl');
  writeFileSync(outside, line('user', 'private'));
  symlinkSync(outside, join(root, 'p', 'link.jsonl'));
  for (const transcript of [outside, join(root, 'p', 'link.jsonl'), join(root, '..', 'x.jsonl'), '/etc/passwd']) {
    await s.hook({ event: 'UserPromptSubmit', session: transcript, transcript });
    assert.equal(s.all.get(transcript)?.transcript, undefined);
  }
  done(s);
});

test('keeps noise out', () => {
  assert.deepEqual(parseLine('not json').entries, []);
  assert.deepEqual(parseLine(line('user', '<system-reminder>x')).entries, []);
  assert.deepEqual(parseLine(line('user', 'x', { isMeta: true })).entries, []);
  assert.deepEqual(parseLine(line('assistant', [{ type: 'thinking', thinking: '' }])).entries, []);
  assert.deepEqual(parseLine(line('user', [{ type: 'tool_result', content: 'lots' }])).entries, []);
  assert.equal(parseLine(line('user', [{ type: 'tool_result', is_error: true, content: [{ text: 'bad' }] }])).entries[0].kind, 'error');
});
