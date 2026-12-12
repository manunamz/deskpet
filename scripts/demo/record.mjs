// Records the README demo: the real app, driven through its own API, on a staged desktop. `node scripts/demo/record.mjs`
// Nothing is filmed off the screen, so it needs no Screen Recording permission and leaves the screen alone for its two and a half minutes:
// the app's windows go invisible, and a hidden page (desk.html) draws a wallpaper, an editor, each window's own frames where
// the window really is, and the cursor and captions. A CDP screencast of that page is the take. Needs ffmpeg.
// Writes scripts/demo/out/raw.mp4 and shots.json (when each shot starts and ends), for scripts/demo/cut.mjs.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import electron from 'electron';

const ROOT = new URL('../..', import.meta.url).pathname;
// The ghost is the wisp, which is the author's and only on their machine (vendor/wisp/); the take shows it.
if (!existsSync(join(ROOT, 'vendor/wisp/deskpet.ts'))) throw new Error('no vendor/wisp/: the demo shows the ghost, so it records on the author\'s machine');
const OUT = join(ROOT, 'scripts/demo/out');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const home = mkdtempSync(join(tmpdir(), 'deskpet-demo-'));
// Everyone starts grown and content, so the line-up shows them at their best.
const now = Date.now();
for (const id of ['sprig', 'capybara', 'dragon', 'axolotl', 'ghost', 'robot', 'cat', 'dog', 'bird', 'hamster', 'rabbit', 'turtle']) {
  writeFileSync(join(home, id === 'sprig' ? 'life.json' : `life-${id}.json`), JSON.stringify({ version: 1, water: 85, energy: 85, joy: 85, growth: 120, heat: 0, asleep: false, bornAt: now - 5 * 86400e3, updatedAt: now }));
}
writeFileSync(join(home, 'config.json'), JSON.stringify({ character: 'ghost', wander: false, menuBar: false, theme: 'dark', modelEngine: 'off', modelName: 'haiku', alfred: false, port: 0 }));

const app = await _electron.launch({ executablePath: electron, args: [ROOT], env: { ...process.env, DESKPET_HOME: home } });
const win = async (name) => {
  for (let i = 0; i < 100; i++) {
    const w = app.windows().find((x) => x.url().endsWith(`/${name}.html`));
    if (w) { await w.waitForLoadState(); return w; }
    await sleep(100);
  }
  throw new Error(`no ${name} window`);
};
await win('pet');
const hit = async (method, path, body) => {
  const { port } = JSON.parse(readFileSync(join(home, 'connection.json'), 'utf8'));
  const token = readFileSync(join(home, 'token'), 'utf8').trim();
  return (await fetch(`http://127.0.0.1:${port}/v1${path}`, { method, headers: { authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) })).json();
};

// The stage: a hidden page the size of the primary display, drawn at 1.5× so the cut comes out at 1080p.
// Every window of the app goes invisible on the real screen but keeps painting, and each frame it paints is copied onto the stage.
const ZOOM = 1.5;
const display = await app.evaluate(({ screen }) => screen.getPrimaryDisplay());
await app.evaluate(async ({ app, BrowserWindow }, { b, zoom, page }) => {
  const desk = new BrowserWindow({ width: Math.round(b.width * zoom), height: Math.round(b.height * zoom), show: false, enableLargerThanScreen: true,
    webPreferences: { offscreen: true, backgroundThrottling: false, nodeIntegration: true, contextIsolation: false } });
  desk.webContents.setFrameRate(30);
  globalThis.desk = desk;
  const kinds = ['settings', 'tail', 'pet', 'log', 'bar'];
  const kind = (w) => (w.webContents.getURL().match(/\/(\w+)\.html$/) ?? [])[1];
  const track = (w) => {
    if (w === desk || w.tracked) return;
    w.tracked = true;
    w.setOpacity(0);
    w.lastFrame = 0;
    w.webContents.beginFrameSubscription(false, (img) => { w.lastFrame = Date.now(); if (!desk.isDestroyed()) desk.webContents.send('frame', w.id, img.toPNG()); });
    w.webContents.invalidate();
  };
  BrowserWindow.getAllWindows().forEach(track);
  // A window made later (settings) is tracked before it's first shown, so it never flashes on the real screen.
  globalThis.onWin = (_e, w) => track(w);
  app.on('browser-window-created', globalThis.onWin);
  globalThis.wins = setInterval(() => {
    if (desk.isDestroyed()) return;
    const list = BrowserWindow.getAllWindows().filter((w) => w !== desk && w.tracked && w.isVisible() && kinds.includes(kind(w)))
      .sort((a, z) => kinds.indexOf(kind(a)) - kinds.indexOf(kind(z)))
      .map((w) => { const c = w.getContentBounds(); return { id: w.id, title: kind(w) === 'settings' ? w.getTitle() : null, b: { ...c, x: c.x - b.x, y: c.y - b.y } }; });
    desk.webContents.send('wins', list);
    // A window that paints nothing new (settings, which isn't transparent) sends no frames, so it gets snapshots instead.
    for (const { id } of list) {
      const w = BrowserWindow.fromId(id);
      if (w.snapping || Date.now() - w.lastFrame < 400) continue;
      w.snapping = true;
      w.webContents.capturePage().then((img) => { w.lastFrame = Date.now(); if (!desk.isDestroyed() && !img.isEmpty()) desk.webContents.send('frame', id, img.toPNG()); }).catch(() => {}).finally(() => { w.snapping = false; });
    }
  }, 33);
  await desk.loadFile(page);
}, { b: display.bounds, zoom: ZOOM, page: join(ROOT, 'scripts/demo/desk.html') });
const stage = (js) => app.evaluate(({}, js) => globalThis.desk.webContents.executeJavaScript(js, true), js);
const caption = (big, small = '') => stage(`caption(${JSON.stringify(big)}, ${JSON.stringify(small)})`);
const card = (text) => stage(`card(${JSON.stringify(text)})`);
const keys = (text) => stage(`keys(${JSON.stringify(text)})`);
/** Glides the drawn cursor to a point on screen, and maybe ripples there. */
const point = async (x, y, click = false) => { await stage(`point(${x - display.bounds.x}, ${y - display.bounds.y}, ${click})`); await sleep(650); };
const at = async (page, name, selector) => {
  const { x: wx, y: wy } = await app.evaluate(({ BrowserWindow }, name) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith(`/${name}.html`)).getContentBounds(), name);
  const r = await page.locator(selector).first().boundingBox();
  return [wx + r.x + r.width / 2, wy + r.y + r.height / 2];
};

// An editor on the staged desktop, where the typing happens.
const area = display.workArea;
const editor = { X: area.x + Math.round(area.width * 0.06), Y: area.y + Math.round(area.height * 0.08), Width: Math.round(area.width * 0.5), Height: Math.round(area.height * 0.66) };
await stage(`editor(${editor.X - display.bounds.x}, ${editor.Y - display.bounds.y}, ${editor.Width}, ${editor.Height}, ${JSON.stringify('# Garden notes\n\n')})`);
const type = (text, ms = 45) => stage(`type(${JSON.stringify(text)}, ${ms})`);
// The pet stands on the desktop just right of the editor, or over its corner when there's no room.
const standX = Math.min(editor.X + editor.Width + 110, area.x + area.width - 120);
const stand = { x: (standX - area.x) / area.width, y: Math.min(0.92, (editor.Y + editor.Height - area.y) / area.height) };
await hit('POST', '/move', stand);
await sleep(4000);

// The intro card is already up, without its fade, when the roll starts, so the first frame is the intro page.
await stage(`$('#card').style.transition = 'none'; card(${JSON.stringify('A desktop pet')}); requestAnimationFrame(() => requestAnimationFrame(() => { $('#card').style.transition = ''; }));`);
await sleep(300);

// Roll: a CDP screencast of the stage, the latest frame written to ffmpeg 30 times a second.
const raw = join(OUT, 'raw.mp4');
const ffmpeg = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
  '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-pix_fmt', 'yuv420p', raw], { stdio: ['pipe', 'inherit', 'inherit'] });
const encoded = new Promise((r) => ffmpeg.on('close', r));
const deskPage = await win('desk');
const cdp = await deskPage.context().newCDPSession(deskPage);
let latest = null;
cdp.on('Page.screencastFrame', (f) => { latest = Buffer.from(f.data, 'base64'); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
const rollStart = Date.now();
let written = 0;
const roll = setInterval(() => {
  if (!latest) return;
  for (const due = Math.floor((Date.now() - rollStart) / (1000 / 30)); written < due; written++) ffmpeg.stdin.write(latest);
}, 1000 / 60);
await sleep(1500);
const t0 = rollStart;
const shots = [];
const shot = async (name, fn) => { const start = (Date.now() - t0) / 1000; await fn(); shots.push({ name, start, end: (Date.now() - t0) / 1000 }); };

/** Waits for the pet to finish tucking or coming out; the walk to the edge takes a while. */
const until = async (away) => {
  for (let i = 0; i < 100; i++) { if ((await hit('GET', '/state')).away === away) return; await sleep(300); }
  console.warn(`still not ${away} after 30 s`);
};
/** Switches pets at once, the way the settings window does. */
const become = async (id) => { const pet = await win('pet'); await pet.evaluate((id) => window.deskpet.invoke('settings-set', { character: id }), id); await sleep(500); };

try {
  await shot('title', async () => { await sleep(2200); await card(null); await sleep(600); });

  await shot('desk', async () => {
    await caption('Keeps you company', 'It sits beside your work and chimes in');
    await type('Tomatoes went in today, along the south fence.\n', 40);
    await hit('POST', '/animate', { name: 'wave' });
    await type('The basil wants more sun than it gets.\n', 40);
    await hit('POST', '/say', { text: 'Basil likes it warm. So do I.' });
    await sleep(2600);
  });

  await shot('care', async () => {
    await caption('Look after it', 'Feed it, play with it, and it grows up');
    const pet = await win('pet');
    const [px, py] = await at(pet, 'pet', '#pet');
    await point(px, py - 20, true);
    await hit('POST', '/care', { action: 'pet' });
    await sleep(1800);
    await hit('POST', '/care', { action: 'play' });
    await sleep(2400);
  });

  await shot('launcher', async () => {
    await caption('A launcher too', 'option+space opens it right where you are');
    await keys('⌥ space');
    await hit('POST', '/bar', {});
    const bar = await win('bar');
    await sleep(700);
    for (const q of ['12*(3+4)', 'define serendipity', 'spell recieve', 'wiki moss']) {
      await bar.fill('#q', '');
      await bar.type('#q', q, { delay: 70 });
      await sleep(1700);
    }
    await caption('It runs your existing workflows too', 'Web searches, snippets, the dictionary');
    await sleep(1800);
    await bar.fill('#q', '');
  });

  await shot('no-ai', async () => {
    await caption('AI is optional', 'Everything so far used no model');
    const bar = await win('bar');
    await bar.type('#q', '? what are you up to', { delay: 60 });
    await sleep(500);
    await bar.press('#q', 'Enter');
    await sleep(3200);
  });

  await shot('ai', async () => {
    await caption('…or plug one in', 'Claude Code, the Claude or OpenAI API, a local model');
    await hit('POST', '/bar', {});
    const bar = await win('bar');
    await bar.type('#q', 'settings', { delay: 60 });
    await bar.press('#q', 'Enter');
    const s = await win('settings');
    await sleep(1200);
    const [sx, sy] = await at(s, 'settings', '#modelEngine');
    await point(sx, sy, true);
    await s.selectOption('#modelEngine', 'claude-code');
    await sleep(1600);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('/settings.html')).close());
    await hit('POST', '/bar', {});
    const bar2 = await win('bar');
    await bar2.type('#q', '? what are you up to', { delay: 60 });
    await bar2.press('#q', 'Enter');
    await sleep(600);
    for (let i = 0; i < 60 && (await hit('GET', '/state')).status === 'thinking'; i++) await sleep(500);
    await sleep(3800);
  });

  await shot('tuck', async () => {
    await caption('Tuck it away', 'It naps off the edge of the screen, but leaves a way to call them back');
    await hit('POST', '/tuck', { to: 'tucked', side: 'right' });
    await until('tucked');
    await type('\nHarvest the beans on Saturday.', 40);
    await sleep(1600);
    await hit('POST', '/tuck', { to: 'no' });
    await until('no');
    await hit('POST', '/move', stand);
    await sleep(2500);
  });

  await shot('cat', async () => {
    await caption('Or a cat', 'Eleven characters, each with its own care, moods and voice');
    await become('cat');
    await sleep(600);
    await hit('POST', '/care', { action: 'pet' });
    await sleep(1800);
    await hit('POST', '/care', { action: 'play' });
    await sleep(2200);
    await hit('POST', '/say', { text: 'You may continue typing. I will supervise.' });
    await sleep(2400);
  });

  await shot('parade', async () => {
    await caption('Pick who keeps you company', 'A bamboo, a capybara, a dragon, a robot, a parakeet…');
    for (const id of ['sprig', 'capybara', 'dragon', 'axolotl', 'robot', 'dog', 'bird', 'hamster', 'rabbit', 'turtle']) {
      await become(id);
      await hit('POST', '/animate', { name: 'hop' });
      await sleep(900);
    }
  });

  await shot('end', async () => { await caption('', ''); await card('A desktop pet, and a launcher too. AI optional.'); await sleep(3200); });
} finally {
  clearInterval(roll);
  await cdp.send('Page.stopScreencast').catch(() => {});
  ffmpeg.stdin.end();
  await encoded;
  writeFileSync(join(OUT, 'shots.json'), JSON.stringify({ display: { bounds: display.bounds, workArea: display.workArea, scale: display.scaleFactor }, shots }, null, 2) + '\n');
  await app.close();
  rmSync(home, { recursive: true, force: true });
}
console.log(`${OUT}: raw.mp4 and shots.json, ${shots.length} shots`);
