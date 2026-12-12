// Cuts scripts/demo/out/raw.mp4 into media/demo.mp4 and media/demo.webp: `node scripts/demo/cut.mjs`
// Each shot is cropped to 16:9 below the menu bar, sped up a little where it's slow, and joined with 0.3 s crossfades.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../..', import.meta.url).pathname;
const OUT = join(ROOT, 'scripts/demo/out');
const { display, shots } = JSON.parse(readFileSync(join(OUT, 'shots.json'), 'utf8'));
const SPEED = { desk: 1.3, care: 1.2, launcher: 1.25, 'no-ai': 1.2, ai: 1.4, tuck: 1.3, cat: 1.2, parade: 1.2 };
const FADE = 0.3;
const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });

// The biggest 16:9 box under the menu bar, centred, in the recording's pixels.
// The recording's own size says how many pixels a point is.
const [vw] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', join(OUT, 'raw.mp4')]).toString().trim().split(',').map(Number);
const s = vw / display.bounds.width, menu = display.workArea.y - display.bounds.y;
let w = display.bounds.width * s, h = (display.bounds.height - menu) * s;
if (w / h > 16 / 9) w = Math.round(h * 16 / 9); else h = Math.round(w * 9 / 16);
const x = Math.round((display.bounds.width * s - w) / 2), y = Math.round(menu * s + ((display.bounds.height - menu) * s - h) / 2);

const parts = shots.map((shot, i) => {
  const speed = SPEED[shot.name] ?? 1;
  const file = join(OUT, `shot${i}.mp4`);
  ff('-ss', String(shot.start), '-to', String(shot.end + 0.2), '-i', join(OUT, 'raw.mp4'),
    '-vf', `crop=${w - (w % 2)}:${h - (h % 2)}:${x}:${y},scale=1920:1080:flags=lanczos,setpts=PTS/${speed},fps=30`, '-an', '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', file);
  return { file, length: (shot.end + 0.2 - shot.start) / speed };
});

// Crossfade each part into the next.
let graph = '', last = '[0:v]', offset = 0;
for (let i = 1; i < parts.length; i++) {
  offset += parts[i - 1].length - FADE;
  graph += `${last}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}[v${i}];`;
  last = `[v${i}]`;
}
mkdirSync(join(ROOT, 'media'), { recursive: true });
ff(...parts.flatMap((p) => ['-i', p.file]), '-filter_complex', graph.slice(0, -1) || 'null', '-map', last,
  '-c:v', 'libx264', '-crf', '28', '-preset', 'veryslow', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(ROOT, 'media/demo.mp4'));

// The looping preview the README shows.
const frames = join(OUT, 'frames');
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames);
ff('-i', join(ROOT, 'media/demo.mp4'), '-vf', 'fps=10,scale=720:-1:flags=lanczos', join(frames, '%05d.png'));
execFileSync('img2webp', ['-loop', '0', '-lossy', '-q', '55', '-m', '6', '-d', '100', ...readdirSync(frames).sort().map((f) => join(frames, f)), '-o', join(ROOT, 'media/demo.webp')], { stdio: 'inherit' });
for (const p of parts) rmSync(p.file);
console.log('media/demo.mp4 and media/demo.webp');
