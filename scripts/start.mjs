import { spawn } from 'node:child_process';
import electron from 'electron';

const args = ['.', ...process.argv.slice(2)];
// Native Wayland forbids apps from placing their own windows; XWayland allows it.
if (process.platform === 'linux') args.push('--ozone-platform=x11');
const child = spawn(electron, args, { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill(s));
