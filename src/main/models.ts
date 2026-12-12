// The manunamz model switch (`@manunamz/kit/models`), for the pet's own replies when no agent is connected.
// The same engines and settings as the kit: MODEL_ENGINE, MODEL_NAME, MODEL_BASE_URL and the API keys.
// The kit itself answers when it is installed; otherwise the same calls are made here, so Deskpet stands alone.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runBrain } from './brain.ts';
import { findBin } from './claude.ts';

export const ENGINES = {
  'claude-code': { title: 'Claude Code', model: 'sonnet', needs: 'Claude Code installed and signed in' },
  anthropic: { title: 'Claude API', model: 'claude-sonnet-5-5', needs: 'ANTHROPIC_API_KEY' },
  openai: { title: 'OpenAI API', model: 'gpt-5', needs: 'OPENAI_API_KEY' },
  local: { title: 'Local model', model: 'llama3.2', needs: 'a server like Ollama or LM Studio (MODEL_BASE_URL)' },
  fake: { title: 'No model (fake)', model: 'echo', needs: 'nothing' },
} as const;
export type Engine = keyof typeof ENGINES;
export const isEngine = (e: unknown): e is Engine => typeof e === 'string' && Object.hasOwn(ENGINES, e);

export interface Ask { system: string; prompt: string; timeoutMs: number }

/** The settings' choice, then MODEL_ENGINE, then Claude Code. Null means chat is off. A demo never calls a model. */
export function pick(chosen: Engine | 'off' | null, name: string | null, env: NodeJS.ProcessEnv = process.env, demo = false): { engine: Engine; model: string } | null {
  if (chosen === 'off') return null;
  if (!isEngine(chosen)) chosen = null;
  const engine: Engine = demo ? 'fake' : chosen ?? (isEngine(env.MODEL_ENGINE) ? env.MODEL_ENGINE : 'claude-code');
  return { engine, model: (engine === 'fake' ? null : name) || env.MODEL_NAME || ENGINES[engine].model };
}

export async function ask(engine: Engine, model: string, q: Ask): Promise<string> {
  if (engine === 'fake') return fake(q.prompt);
  const kit = await import(KIT).catch(() => null) as { ask(p: string, o: object): Promise<string> } | null;
  if (kit) return kit.ask(q.prompt, { engine, model, system: q.system, signal: AbortSignal.timeout(q.timeoutMs) });
  switch (engine) {
    case 'claude-code': return claudeCode(model, q);
    case 'anthropic': return anthropic(model, q);
    case 'openai': return openai('https://api.openai.com/v1', process.env.OPENAI_API_KEY, model, q);
    case 'local': return openai(process.env.MODEL_BASE_URL || 'http://127.0.0.1:11434/v1', process.env.MODEL_API_KEY, model, q);
  }
}

// A variable, so the bundler leaves it for Node to find at run time, or not.
const KIT = '@manunamz/kit/models';

/** The last thing said to it, back again: a demo shows the round trip without a model. */
function fake(prompt: string): string {
  const said = prompt.split('\n').filter((l) => l.startsWith('Human: ')).at(-1)?.slice(7).trim();
  return `[fake] No model in this run, so I can only say it back: ${said ?? prompt}`;
}

// A plain question-and-answer session, as the kit runs it: no tools, no settings, hooks or MCP, nothing saved, an empty folder.
async function claudeCode(model: string, q: Ask): Promise<string> {
  const claude = process.env.CLAUDE_BIN || findBin('claude');
  if (!claude) throw new Error('Claude Code is not installed, or not where I can find it');
  const cwd = mkdtempSync(join(tmpdir(), 'deskpet-model-'));
  try {
    return await runBrain([claude, '-p', '--model', model, '--system-prompt', q.system, '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence'], q.prompt, cwd, q.timeoutMs);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

async function anthropic(model: string, q: Ask): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('the Claude API needs ANTHROPIC_API_KEY');
  const j = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    { model, max_tokens: 400, system: q.system, messages: [{ role: 'user', content: q.prompt }] }, q.timeoutMs);
  return (j.content ?? []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('').trim();
}

async function openai(base: string, key: string | undefined, model: string, q: Ask): Promise<string> {
  if (!key && base.startsWith('https://api.openai.com')) throw new Error('the OpenAI API needs OPENAI_API_KEY');
  const j = await post(`${base.replace(/\/$/, '')}/chat/completions`, key ? { authorization: `Bearer ${key}` } : {},
    { model, messages: [{ role: 'system', content: q.system }, { role: 'user', content: q.prompt }] }, q.timeoutMs);
  return String(j.choices?.[0]?.message?.content ?? '').trim();
}

async function post(url: string, headers: Record<string, string>, body: unknown, timeoutMs: number): Promise<any> {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message ?? `${new URL(url).host} said ${r.status}`);
  return j;
}
