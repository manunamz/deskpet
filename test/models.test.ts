import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ask, pick } from '../src/main/models.ts';

test('the model switch: settings, then MODEL_ENGINE, then Claude Code', () => {
  assert.deepEqual(pick(null, null, {}), { engine: 'claude-code', model: 'sonnet' });
  assert.deepEqual(pick(null, null, { MODEL_ENGINE: 'local', MODEL_NAME: 'qwen3' }), { engine: 'local', model: 'qwen3' });
  assert.deepEqual(pick('anthropic', null, { MODEL_ENGINE: 'local' }), { engine: 'anthropic', model: 'claude-sonnet-5-5' });
  assert.deepEqual(pick('openai', 'gpt-5-mini', {}), { engine: 'openai', model: 'gpt-5-mini' });
  assert.deepEqual(pick(null, null, { MODEL_ENGINE: 'nonsense' }), { engine: 'claude-code', model: 'sonnet' });
  assert.equal(pick('off', null, { MODEL_ENGINE: 'anthropic' }), null);
});

test('a demo never calls a model', () => {
  assert.deepEqual(pick('anthropic', 'x', { MODEL_ENGINE: 'openai' }, true), { engine: 'fake', model: 'echo' });
});

test('the fake engine says back the last thing said to it', async () => {
  const reply = await ask('fake', 'echo', { system: 'You are Sprig.', prompt: 'Human: hi\nSprig: hello\nHuman: how are you?\nSprig:', timeoutMs: 1000 });
  assert.match(reply, /^\[fake\] .*how are you\?$/);
});

test('Claude Code runs as a plain question and answer, with nothing of yours loaded', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'deskpet-claude-'));
  const bin = join(dir, 'claude');
  writeFileSync(bin, '#!/bin/sh\nprintf "%s|" "$@"; printf "cwd=%s stdin=" "$PWD"; cat\n');
  chmodSync(bin, 0o755);
  process.env.CLAUDE_BIN = bin;
  try {
    const out = await ask('claude-code', 'haiku', { system: 'Be a pet.', prompt: 'Human: hi', timeoutMs: 5000 });
    assert.match(out, /^-p\|--model\|haiku\|--system-prompt\|Be a pet\.\|--tools\|\|--strict-mcp-config\|--setting-sources\|\|--no-session-persistence\|/);
    assert.match(out, /cwd=\S*deskpet-model-\S* stdin=Human: hi$/);
  } finally { delete process.env.CLAUDE_BIN; }
});

test('an API engine without its key says what it needs', async () => {
  const key = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try { await assert.rejects(ask('anthropic', 'm', { system: '', prompt: '', timeoutMs: 1000 }), /ANTHROPIC_API_KEY/); }
  finally { if (key) process.env.ANTHROPIC_API_KEY = key; }
});
