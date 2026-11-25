import { spawn } from 'node:child_process';
import type { Natural, NaturalVoice } from './natural.ts';

/** A Kokoro voice, and what stands in for it: a macOS voice with words per minute, or an espeak variant with speed and pitch for Linux. */
export interface Voice { mac: [name: string, rate: number]; linux: [voice: string, speed: number, pitch: number]; natural?: Natural }

let current: { kill(): unknown } | null = null;
let onTalk: (talking: boolean) => void = () => {};

export function whenTalking(fn: (talking: boolean) => void): void { onTalk = fn; }
export const talking = () => current !== null;

/** Command lines to try in order. The voice may not be installed, so a plain one follows it. */
export function speakers(v: Voice, platform = process.platform): [string, string[]][] {
  if (platform === 'darwin') {
    const rate = ['-r', String(v.mac[1]), '-f', '-'];
    return [['say', ['-v', v.mac[0], ...rate]], ['say', rate]];
  }
  const espeak = ['-v', v.linux[0], '-s', String(v.linux[1]), '-p', String(v.linux[2]), '--stdin'];
  return [['espeak-ng', espeak], ['espeak', espeak], ['spd-say', ['-e', '-w']]];
}

/** What is worth saying: no code, links or emoji, and nothing a synth would take for a command. */
export function sayable(text: string): string {
  return text.replace(/```[\s\S]*?```/g, ' ').replace(/https?:\/\/\S+/g, 'a link').replace(/\[\[|\]\]|[*_`#]/g, ' ')
    .replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 1500);
}

/** Text goes in on stdin, so nothing an agent says can be read as a flag. */
export function speak(text: string, v: Voice, natural?: NaturalVoice): void {
  hush();
  const words = sayable(text);
  if (!words) return;
  const tries = speakers(v);
  const next = () => {
    const t = tries.shift();
    if (!t) { onTalk(false); return; }
    const child = spawn(t[0], t[1], { stdio: ['pipe', 'ignore', 'ignore'] });
    current = child;
    let over = false;
    const done = (failed: boolean) => {
      if (over) return;
      over = true;
      if (current !== child) return;
      current = null;
      if (failed) next(); else onTalk(false);
    };
    child.on('error', () => done(true));
    child.on('close', (code) => done(code !== 0));
    child.stdin!.on('error', () => {});
    child.stdin!.end(words);
  };
  onTalk(true);
  if (!natural?.installed || !v.natural) return next();
  const mine = { kill: () => playing?.kill() };
  let playing: { kill(): void } | undefined;
  current = mine;
  playing = natural.speak(words, v.natural, (heard) => {
    if (current !== mine) return;
    current = null;
    if (heard) onTalk(false); else next();
  });
}

export function hush(): void {
  const was = current;
  current = null;
  was?.kill();
  if (was) onTalk(false);
}
