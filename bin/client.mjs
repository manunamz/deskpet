import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const home = process.env.DESKPET_HOME
  || (process.platform === 'darwin' ? join(homedir(), 'Library/Application Support/deskpet') : join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'deskpet'));

export function connection() {
  try {
    const { port } = JSON.parse(readFileSync(join(home, 'connection.json'), 'utf8'));
    return { port, token: readFileSync(join(home, 'token'), 'utf8').trim() };
  } catch { throw new Error('Deskpet has not been started yet (no connection.json in ' + home + ')'); }
}

export async function call(method, path, body, { name = 'cli', signal } = {}) {
  const { port, token } = connection();
  let res;
  try {
    res = await fetch(`http://127.0.0.1:${port}/v1${path}`, {
      method, signal,
      headers: { authorization: `Bearer ${token}`, 'x-agent-name': name, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) { throw e.name === 'AbortError' ? e : new Error('Deskpet is not running'); }
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}
