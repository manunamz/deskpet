// Records until the speaker goes quiet. The microphone is only open between start and stop.

const RATE = 16_000;
const QUIET_AFTER = 1400;
const NOTHING_AFTER = 6000;
const LONGEST = 30_000;

export class Mic {
  private end: ((keep: boolean) => void) | null = null;

  get on(): boolean { return this.end !== null; }

  stop(keep = true): void { this.end?.(keep); }

  /** Resolves with 16-bit mono PCM, or null if nothing was said. */
  async record(): Promise<Int16Array | null> {
    if (this.end) return null;
    let cancelled = false;
    this.end = () => { cancelled = true; };
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false }); }
    catch (e) { this.end = null; throw e; }
    const ctx = new AudioContext({ sampleRate: RATE });
    try {
      if (cancelled) return null;
      await ctx.resume();
      return await new Promise<Int16Array | null>((resolve) => {
        const source = ctx.createMediaStreamSource(stream), tap = ctx.createScriptProcessor(2048, 1, 1);
        const parts: Int16Array[] = [];
        const began = performance.now();
        let floor = 0.006, spoke = 0, last = 0;
        const finish = (keep: boolean) => {
          tap.onaudioprocess = null;
          source.disconnect();
          tap.disconnect();
          resolve(keep && spoke > 2 ? join(parts) : null);
        };
        this.end = finish;
        tap.onaudioprocess = (e) => {
          const s = e.inputBuffer.getChannelData(0), now = performance.now();
          const pcm = new Int16Array(s.length);
          let sum = 0;
          for (let i = 0; i < s.length; i++) { sum += s[i] * s[i]; pcm[i] = Math.max(-1, Math.min(1, s[i])) * 32767; }
          parts.push(pcm);
          const loud = Math.sqrt(sum / s.length);
          if (loud > Math.max(0.012, floor * 3)) { spoke++; last = now; }
          else floor = floor * 0.95 + loud * 0.05; // learn the room
          if (spoke > 2 ? now - last > QUIET_AFTER : now - began > NOTHING_AFTER) finish(true);
          else if (now - began > LONGEST) finish(true);
        };
        source.connect(tap);
        tap.connect(ctx.destination);
      });
    } finally {
      this.end = null;
      for (const t of stream.getTracks()) t.stop();
      void ctx.close();
    }
  }
}

function join(parts: Int16Array[]): Int16Array {
  const out = new Int16Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
