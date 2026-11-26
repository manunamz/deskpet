// Plugs Deskpet's MCP server into Claude Code for one folder, through Claude Code's own `claude mcp` commands.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

const NAME = 'deskpet';

/** Apps opened from the Finder get a bare PATH, so the usual install places are tried too. */
export function findBin(name: string, path = process.env.PATH ?? ''): string | null {
  const dirs = [...path.split(delimiter), '/opt/homebrew/bin', '/usr/local/bin', join(homedir(), '.local/bin'), join(homedir(), '.claude/local'), join(homedir(), '.volta/bin')];
  return dirs.filter(Boolean).map((d) => join(d, name)).find((p) => existsSync(p)) ?? null;
}

/** Whether Claude Code has it for this folder. Read from its file, so asking costs nothing. */
export function mcpOn(folder: string, file = join(homedir(), '.claude.json')): boolean {
  try {
    const d = JSON.parse(readFileSync(file, 'utf8'));
    return Object.hasOwn(d?.projects?.[folder]?.mcpServers ?? {}, NAME);
  } catch { return false; }
}

/** Null when it worked; otherwise what went wrong. */
export async function switchMcp(on: boolean, folder: string, cli: string): Promise<string | null> {
  const claude = findBin('claude');
  if (!claude) return 'Claude Code is not installed, or not where I can find it.';
  const node = findBin('node');
  if (on && !node) return 'I need Node.js on your PATH to run the MCP server.';
  if (mcpOn(folder) === on) return null;
  const args = on ? ['mcp', 'add', '-s', 'local', NAME, '--', node!, cli, 'mcp'] : ['mcp', 'remove', '-s', 'local', NAME];
  return new Promise((res) => {
    // `claude` may itself be a node script.
    const env = { ...process.env, PATH: [node && dirname(node), process.env.PATH].filter(Boolean).join(delimiter) };
    execFile(claude, args, { cwd: folder, env, timeout: 20_000 }, (e, _out, err) => res(e ? (err.trim() || e.message).split('\n')[0] : null));
  });
}

/** Whether Deskpet's hooks are in the folder's own Claude Code settings. */
export function hooksOn(folder: string): boolean {
  try {
    const { hooks } = JSON.parse(readFileSync(join(folder, '.claude/settings.local.json'), 'utf8'));
    return JSON.stringify(hooks ?? {}).match(/deskpet\/bin\/hook\.mjs"/) !== null;
  } catch { return false; }
}

/** Through `deskpet hooks`, which leaves everything else in the file alone. */
export async function switchHooks(on: boolean, folder: string, cli: string): Promise<string | null> {
  const node = findBin('node');
  if (!node) return 'I need Node.js on your PATH to change the hooks.';
  return new Promise((res) => {
    execFile(node, [cli, 'hooks', on ? 'on' : 'off', folder], { timeout: 20_000 }, (e, _out, err) => res(e ? (err.trim() || e.message).split('\n')[0] : null));
  });
}
