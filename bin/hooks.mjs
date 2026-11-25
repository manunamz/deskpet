// Adds or removes Deskpet's hooks in a Claude Code settings file, leaving everything else in it alone.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'hook.mjs');
const EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'Notification', 'Stop', 'StopFailure', 'SessionEnd'];
// Found by its file name, so it is still recognised after the folder moves.
const ours = (h) => h?.type === 'command' && Array.isArray(h.args) && /deskpet\/bin\/hook\.mjs$/.test(h.args[0] ?? '');

// The node on PATH outlives an upgrade; the one running now may be in a versioned folder.
function stableNode() {
  const found = (process.env.PATH ?? '').split(delimiter).map((d) => join(d, 'node')).find((p) => existsSync(p));
  return found ?? process.execPath;
}

export function settingsPath(folder) {
  return folder ? join(resolve(folder), '.claude', 'settings.local.json') : join(homedir(), '.claude', 'settings.json');
}

export function edit(settings, on, script = SCRIPT, node = stableNode()) {
  const out = structuredClone(settings);
  const hooks = out.hooks ?? {};
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) continue;
    hooks[event] = groups
      .map((g) => (g?.hooks?.some(ours) ? { ...g, hooks: g.hooks.filter((h) => !ours(h)) } : g))
      .filter((g) => !(g && Array.isArray(g.hooks) && g.hooks.length === 0));
    if (!hooks[event].length) delete hooks[event];
  }
  if (on) {
    for (const e of EVENTS) (hooks[e] ??= []).push({ hooks: [{ type: 'command', command: node, args: [script], async: true, timeout: 5 }] });
  }
  if (Object.keys(hooks).length) out.hooks = hooks; else delete out.hooks;
  return out;
}

export function switchHooks(on, folder) {
  const path = settingsPath(folder);
  const had = existsSync(path);
  if (!had && !on) return { path };
  const before = had ? JSON.parse(readFileSync(path, 'utf8')) : {};
  mkdirSync(dirname(path), { recursive: true });
  let backup;
  if (had) copyFileSync(path, (backup = `${path}.before-deskpet`));
  writeFileSync(`${path}.tmp`, JSON.stringify(edit(before, on), null, 2) + '\n');
  renameSync(`${path}.tmp`, path);
  return { path, backup };
}
