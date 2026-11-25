import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

export interface App { name: string; path: string; keywords?: string }

const mac = process.platform === 'darwin';

export async function findApps(): Promise<App[]> {
  return mac ? macApps() : linuxApps();
}

async function macApps(): Promise<App[]> {
  const out: App[] = [];
  const scan = async (dir: string, depth: number): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const path = join(dir, e.name);
      if (e.name.endsWith('.app')) out.push({ name: e.name.slice(0, -4), path });
      else if (e.isDirectory() && depth > 0) await scan(path, depth - 1);
    }
  };
  await Promise.all(['/Applications', '/System/Applications', join(homedir(), 'Applications')].map((d) => scan(d, 1)));
  out.push({ name: 'Finder', path: '/System/Library/CoreServices/Finder.app' });
  return out;
}

export function parseDesktopEntry(text: string): { name: string; keywords: string } | null {
  let inEntry = false;
  const f: Record<string, string> = {};
  for (const line of text.split('\n')) {
    if (line.startsWith('[')) { inEntry = line.trim() === '[Desktop Entry]'; continue; }
    const at = line.indexOf('=');
    if (inEntry && at > 0) f[line.slice(0, at).trim()] ??= line.slice(at + 1).trim();
  }
  if (f.Type !== 'Application' || !f.Name || f.NoDisplay === 'true' || f.Hidden === 'true') return null;
  return { name: f.Name, keywords: [f.GenericName, f.Keywords].filter(Boolean).join(' ').replace(/;/g, ' ') };
}

async function linuxApps(): Promise<App[]> {
  const home = process.env.XDG_DATA_HOME || join(homedir(), '.local/share');
  const system = (process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter(Boolean);
  const dirs = new Set([home, ...system, '/var/lib/flatpak/exports/share', join(home, 'flatpak/exports/share'), '/var/lib/snapd/desktop']);
  const byId = new Map<string, App | null>();
  for (const d of dirs) {
    const root = join(d, 'applications');
    const files = await readdir(root, { recursive: true }).catch(() => [] as string[]);
    for (const rel of files) {
      if (!rel.endsWith('.desktop')) continue;
      const id = rel.replaceAll('/', '-');
      if (byId.has(id)) continue; // earlier directories shadow later ones, including hidden entries
      const entry = parseDesktopEntry(await readFile(join(root, rel), 'utf8').catch(() => ''));
      byId.set(id, entry && { ...entry, path: join(root, rel) });
    }
  }
  return [...byId.values()].filter((a) => a !== null);
}

export function run(cmd: string, args: string[], opts: { timeout?: number; cwd?: string; signal?: AbortSignal } = {}): Promise<string> {
  return new Promise((res) => {
    execFile(cmd, args, { timeout: 4000, maxBuffer: 4 << 20, ...opts }, (_e, stdout) => res(stdout ?? ''));
  });
}

const SKIP = new Set(['node_modules', '.git', 'Library', '.cache', 'target', 'dist', '__pycache__', 'venv']);

async function walk(query: string, limit: number): Promise<string[]> {
  const q = query.toLowerCase(), out: string[] = [], deadline = Date.now() + 1500;
  const queue = [homedir()];
  while (queue.length && out.length < limit && Date.now() < deadline) {
    const dir = queue.shift()!;
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
      const path = join(dir, e.name);
      if (e.name.toLowerCase().includes(q)) out.push(path);
      if (e.isDirectory()) queue.push(path);
    }
  }
  return out;
}

let locate: string | undefined;

export async function findFiles(query: string, limit = 40): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  let found: string[];
  if (mac) {
    found = (await run('mdfind', ['-onlyin', homedir(), '-name', q], { timeout: 2500 })).split('\n');
  } else {
    locate ??= ['/usr/bin/plocate', '/usr/bin/locate'].find((p) => existsSync(p)) ?? '';
    found = locate ? (await run(locate, ['-i', '-l', '400', '--', q])).split('\n').filter((p) => p.startsWith(homedir())) : [];
    if (!found.some(Boolean)) found = await walk(q, limit);
  }
  const needle = q.toLowerCase();
  const noisy = (p: string) => p.slice(homedir().length).split('/').some((s) => SKIP.has(s) || (s.startsWith('.') && s.length > 1));
  const rank = (p: string) => {
    const b = basename(p).toLowerCase();
    return (b.startsWith(needle) ? 0 : b.includes(needle) ? 1 : 2) * 100 + p.split('/').length;
  };
  return found.filter((p) => p && !noisy(p)).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}

export async function listPath(query: string, limit = 40): Promise<{ path: string; dir: boolean }[]> {
  const full = query.startsWith('~') ? homedir() + query.slice(1) : query;
  const cut = full.lastIndexOf('/');
  const dir = cut < 0 ? full : full.slice(0, cut) || '/';
  const prefix = cut < 0 ? '' : full.slice(cut + 1).toLowerCase();
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  return entries
    .filter((e) => e.name.toLowerCase().startsWith(prefix) && (prefix.startsWith('.') || !e.name.startsWith('.')))
    .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((e) => ({ path: resolve(dir, e.name), dir: e.isDirectory() }));
}
