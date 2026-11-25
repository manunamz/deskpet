// Natural voices: Kokoro, a small speech model, in a Python process on this computer.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Kokoro voices and how much of each, with speed and pitch around 1. */
export interface Natural { blend: Record<string, number>; speed?: number; pitch?: number; robot?: boolean }

const IDLE = 10 * 60_000;
const PLAYERS = process.platform === 'darwin' ? ['afplay'] : ['pw-play', 'paplay', 'aplay'];

/** "af_heart", or a mix like "af_heart+bf_emma". Anything else is a system voice. */
export function blendOf(name: string): Record<string, number> | null {
  const names = name.split('+').map((n) => n.trim());
  return names.every((n) => /^[a-z]{2}_[a-z]+$/.test(n)) ? Object.fromEntries(names.map((n) => [n, 1])) : null;
}

export class NaturalVoice {
  dir: string;
  script: string;
  players: string[];
  private worker: ChildProcess | null = null;
  private folder = '';
  private id = 0;
  private hear: (m: { id: number; file?: string; end?: boolean; error?: string }) => void = () => {};
  private lost: () => void = () => {};
  private idle: NodeJS.Timeout | undefined;

  constructor(dir: string, script: string, players = PLAYERS) { this.dir = dir; this.script = script; this.players = players; }

  private get parts() { return [join(this.dir, 'venv/bin/python'), join(this.dir, 'kokoro-v1.0.onnx'), join(this.dir, 'voices-v1.0.bin')] as const; }
  get installed() { return this.parts.every((p) => existsSync(p)); }

  /** Loads the model ahead of need; it is let go again after a while unused. */
  warm(): void {
    if (!this.installed) return;
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.close(), IDLE);
    if (this.worker) return;
    const [python, model, voices] = this.parts;
    const folder = this.folder = mkdtempSync(join(tmpdir(), 'deskpet-voice-'));
    const child = this.worker = spawn(python, ['-I', '-c', readFileSync(this.script, 'utf8'), model, voices, folder], { stdio: ['pipe', 'pipe', 'ignore'] });
    let buf = '';
    child.stdout!.setEncoding('utf8').on('data', (d: string) => {
      const lines = (buf + d).split('\n');
      buf = lines.pop()!;
      for (const l of lines) { try { this.hear(JSON.parse(l)); } catch { /* not ours */ } }
    });
    child.stdin!.on('error', () => {});
    const gone = () => {
      rmSync(folder, { recursive: true, force: true });
      if (this.worker !== child) return;
      this.worker = null;
      this.lost();
    };
    child.on('error', gone);
    child.on('close', gone);
  }

  /** Plays each sentence as it is ready. `done(false)` means nothing was heard, so another voice can try. */
  speak(text: string, v: Natural, done: (heard: boolean) => void): { kill(): void } {
    this.warm();
    const id = ++this.id;
    const queue: string[] = [];
    let player: ChildProcess | null = null, ended = false, heard = false, over = false;
    const send = (o: object) => this.worker?.stdin!.write(JSON.stringify(o) + '\n');
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(slow);
      if (this.worker) this.warm();
      done(heard);
    };
    const slow = setTimeout(() => { if (!heard) { this.close(); finish(); } }, 20_000);
    const play = (file: string, which = 0) => {
      const cmd = this.players[which];
      if (!cmd) { ended = true; queue.length = 0; send({ id: ++this.id }); return finish(); }
      const child = player = spawn(cmd, [file], { stdio: 'ignore' });
      let closed = false;
      const next = (ok: boolean) => {
        if (closed) return;
        closed = true;
        if (over) { rmSync(file, { force: true }); return; }
        if (!ok) return play(file, which + 1);
        rmSync(file, { force: true });
        player = null;
        heard = true;
        step();
      };
      child.on('error', () => next(false));
      child.on('close', (code) => next(code === 0));
    };
    const step = () => {
      if (player || over) return;
      const file = queue.shift();
      if (file) { clearTimeout(slow); play(file); } else if (ended) finish();
    };
    this.hear = (m) => {
      if (m.id !== id || over) { if (m.file) rmSync(m.file, { force: true }); return; }
      if (m.file) queue.push(m.file); else ended = true;
      step();
    };
    this.lost = () => { ended = true; step(); };
    if (this.worker) send({ id, text, ...v }); else finish();
    return {
      kill: () => {
        if (over) return;
        over = true;
        clearTimeout(slow);
        if (this.id === id) send({ id: ++this.id });
        player?.kill();
        for (const f of queue) rmSync(f, { force: true });
      },
    };
  }

  close(): void {
    clearTimeout(this.idle);
    const w = this.worker;
    if (!w) return;
    this.worker = null;
    w.kill();
    rmSync(this.folder, { recursive: true, force: true });
    this.lost();
  }
}
