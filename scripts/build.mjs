import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
const shared = { bundle: true, sourcemap: true, logLevel: 'warning' };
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
