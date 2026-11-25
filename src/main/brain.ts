import { spawn } from 'node:child_process';
import type { Character } from '../shared/characters.ts';
import { ANIMATIONS, EMOTIONS } from '../shared/rig.ts';

export interface Turn { who: 'user' | 'pet'; text: string }

export function buildPrompt({ name, persona }: Character, about: string, history: Turn[]): string {
  return [
    `You are ${name}, ${persona}. You live on someone's desktop. Keep to one to three short sentences, plain text, no markdown.`,
    `How you are right now: ${about}`,
    `You may act by writing one stage direction in square brackets: ${[...Object.keys(ANIMATIONS), ...Object.keys(EMOTIONS)].map((a) => `[${a}]`).join(' ')}`,
    '',
    ...history.map((t) => `${t.who === 'user' ? 'Human' : name}: ${t.text}`),
    `${name}:`,
  ].join('\n');
}

export function runBrain(command: string[], prompt: string, cwd: string, timeoutMs: number): Promise<string> {
  return new Promise((res, rej) => {
    const child = spawn(command[0], command.slice(1), { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => { child.kill(); rej(new Error('took too long')); }, timeoutMs);
    child.stdout.on('data', (d) => { if (out.length < 20_000) out += d; });
    child.stderr.on('data', (d) => { if (err.length < 2000) err += d; });
    child.stdin.on('error', () => {});
    child.on('error', (e) => { clearTimeout(timer); rej(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && out.trim()) res(out.trim());
      else rej(new Error(err.trim().split('\n').at(-1) || `exited with ${code}`));
    });
    child.stdin.end(prompt);
  });
}
