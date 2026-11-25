import { spawn, type ChildProcess } from 'node:child_process';

let current: ChildProcess | null = null;

/** Text goes in on stdin, so nothing an agent says can be read as a flag. */
export function speak(text: string): void {
  hush();
  const tries: [string, string[]][] = process.platform === 'darwin'
    ? [['say', ['-f', '-']]]
    : [['espeak-ng', ['--stdin']], ['espeak', ['--stdin']], ['spd-say', ['-e']]];
  const next = () => {
    const t = tries.shift();
    if (!t) return;
    const child = spawn(t[0], t[1], { stdio: ['pipe', 'ignore', 'ignore'] });
    current = child;
    child.on('error', next);
    child.stdin!.on('error', () => {});
    // Speech synths read [[...]] as control codes.
    child.stdin!.end(text.replace(/\[\[|\]\]/g, ' '));
  };
  next();
}

export function hush(): void { current?.kill(); current = null; }
