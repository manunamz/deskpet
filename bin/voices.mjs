// Fetches Kokoro, the speech model behind the natural voices. Nothing here turns sound on.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const FROM = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0';
const FILES = {
  'kokoro-v1.0.onnx': '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5',
  'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
};
const PACKAGE = 'kokoro-onnx==0.6.1';

export function voicesDir() {
  const home = process.env.DESKPET_HOME ?? (process.platform === 'darwin'
    ? join(homedir(), 'Library/Application Support/deskpet')
    : join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'deskpet'));
  return join(home, 'kokoro');
}

async function sum(file) {
  const h = createHash('sha256');
  for await (const c of createReadStream(file)) h.update(c);
  return h.digest('hex');
}

export async function installVoices() {
  const dir = voicesDir(), venv = join(dir, 'venv'), python = join(venv, 'bin/python');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  const has = (cmd) => { try { execFileSync(cmd, ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } };
  const uv = has('uv');
  if (!existsSync(python)) {
    if (uv) run('uv', ['venv', '-q', '--python', '3.12', venv]);
    else run('python3', ['-m', 'venv', venv]);
  }
  if (uv) run('uv', ['pip', 'install', '-q', '--python', python, PACKAGE]);
  else run(python, ['-m', 'pip', 'install', '-q', PACKAGE]);
  for (const [name, want] of Object.entries(FILES)) {
    const file = join(dir, name), part = `${file}.part`;
    if (existsSync(file) && await sum(file) === want) continue;
    console.log(`Fetching ${name}…`);
    const res = await fetch(`${FROM}/${name}`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(part));
    if (await sum(part) !== want) { rmSync(part); throw new Error(`${name} is not the file that was expected`); }
    renameSync(part, file);
  }
  return dir;
}
