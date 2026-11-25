// Turns a recording into words with whisper.cpp, on this computer.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

export const RATE = 16_000;

export function findWhisper(configured: string): string | null {
  if (configured.includes('/')) return existsSync(configured) ? configured : null;
  // Apps opened from Finder do not get the shell's PATH.
  const dirs = [...(process.env.PATH ?? '').split(delimiter), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'];
  return dirs.map((d) => join(d, configured)).find((p) => existsSync(p)) ?? null;
}

/** 16-bit mono PCM with a WAV header. */
export function wav(pcm: Buffer): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Whisper labels what it hears besides words, like [BLANK_AUDIO] or (wind). None of that was said. */
export function words(out: string): string {
  const text = out.replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ').replace(/\s+/g, ' ').trim();
  return /\p{L}|\p{N}/u.test(text) ? text.slice(0, 2000) : '';
}

export async function transcribe(bin: string, model: string, pcm: Buffer): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'deskpet-'));
  try {
    const file = join(dir, 'heard.wav');
    await writeFile(file, wav(pcm), { mode: 0o600 });
    const out = await new Promise<string>((res, rej) => {
      execFile(bin, ['-m', model, '-f', file, '-nt', '-np'], { timeout: 60_000, maxBuffer: 1 << 20 }, (e, stdout) => (e ? rej(new Error('whisper could not read that')) : res(stdout)));
    });
    return words(out);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
