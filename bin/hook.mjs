// Claude Code runs this on its hook events. It passes on what happened and where, never prompts, code or output,
// and it never fails: if the pet is not running there is nobody to tell.
import { call } from './client.mjs';

const at = Date.now();
try {
  let raw = '';
  for await (const c of process.stdin) raw += c;
  const h = JSON.parse(raw);
  await call('POST', '/claude', {
    event: h.hook_event_name, session: h.session_id, cwd: h.cwd, transcript: h.transcript_path, tool: h.tool_name, notice: h.notification_type, at,
  }, { name: 'claude-code', signal: AbortSignal.timeout(1500) });
} catch { /* nobody home */ }
