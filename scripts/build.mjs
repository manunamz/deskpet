import { build } from 'esbuild';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

rmSync('dist', { recursive: true, force: true });
// The wisp is the author's, all rights reserved, and never committed: when vendor/wisp/ is here (and DESKPET_WISP isn't 0),
// it stands in for src/shared/wisp.ts, and the ghost is in. A release leaves it out.
const WISP = resolve('vendor/wisp/deskpet.ts');
const wisp = { name: 'wisp', setup(b) {
  if (existsSync(WISP) && process.env.DESKPET_WISP !== '0') b.onResolve({ filter: /(^|\/)wisp\.ts$/ }, (a) => (a.importer === WISP ? undefined : { path: WISP }));
} };
const shared = { bundle: true, sourcemap: true, logLevel: 'warning', plugins: [wisp] };
await build({
  ...shared, platform: 'node', format: 'cjs', external: ['electron'],
  entryPoints: { main: 'src/main/main.ts', preload: 'src/main/preload.ts' },
  outdir: 'dist', outExtension: { '.js': '.cjs' },
});
await build({
  ...shared, platform: 'browser', format: 'iife',
  entryPoints: { pet: 'src/renderer/pet.ts', bar: 'src/renderer/bar.ts', log: 'src/renderer/log.ts', tail: 'src/renderer/tail.ts', settings: 'src/renderer/settings.ts' },
  outdir: 'dist',
});
cpSync('src/main/kokoro.py', 'dist/kokoro.py');
for (const f of ['pet.html', 'bar.html', 'pet.css', 'bar.css', 'log.html', 'log.css', 'tail.html', 'tail.css', 'settings.html', 'settings.css']) cpSync(`src/renderer/${f}`, `dist/${f}`);
