// Drives the built app in hidden windows: `yarn test:e2e`. Each run gets its own home folder and any free port, so your pet is left alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import electron from 'electron';

const ROOT = new URL('../..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch(config = {}, env = {}) {
  const home = mkdtempSync(join(tmpdir(), 'deskpet-e2e-'));
  writeFileSync(join(home, 'config.json'), JSON.stringify({ wander: false, port: 0, ...config }));
  const app = await _electron.launch({ executablePath: electron, args: [ROOT], env: { ...process.env, DESKPET_HOME: home, DESKPET_HIDDEN: '1', ...env } });
  const win = async (name) => {
    for (let i = 0; i < 100; i++) {
      const w = app.windows().find((x) => x.url().endsWith(`/${name}.html`));
      if (w) { await w.waitForLoadState(); return w; }
      await sleep(100);
    }
    throw new Error(`no ${name} window`);
  };
  await win('pet');
  await sleep(1500);
  const hit = async (method, path, body) => {
    const { port } = JSON.parse(readFileSync(join(home, 'connection.json'), 'utf8'));
    const token = readFileSync(join(home, 'token'), 'utf8').trim();
    const res = await fetch(`http://127.0.0.1:${port}/v1${path}`, { method, headers: { authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
    return res.json();
  };
  const type = async (q) => {
    await hit('POST', '/bar', {});
    const bar = await win('bar');
    await bar.fill('#q', q);
    await sleep(500);
    return bar;
  };
  const file = () => JSON.parse(readFileSync(join(home, 'config.json'), 'utf8'));
  const close = async () => { await app.close(); rmSync(home, { recursive: true, force: true }); };
  return { app, win, hit, type, file, close };
}

const until = async (fn, ms = 20_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) if (await fn()) return;
  throw new Error('timed out');
};

test('the launcher finds things and answers sums', async () => {
  const d = await launch();
  try {
    const bar = await d.type('12*3');
    assert.match(await bar.textContent('#list'), /36/);
    await bar.fill('#q', 'tuck');
    await sleep(400);
    assert.match(await bar.textContent('#list'), /Tuck .* away/);
  } finally { await d.close(); }
});

test('care, and tucking away and back', async () => {
  const d = await launch();
  try {
    await d.hit('POST', '/care', { action: 'water' });
    await d.hit('POST', '/tuck', { to: 'tucked' });
    await until(async () => (await d.hit('GET', '/state')).away === 'tucked');
    await d.hit('POST', '/tuck', { to: 'no' });
    await until(async () => (await d.hit('GET', '/state')).away === 'no');
  } finally { await d.close(); }
});

test('the settings window saves what you change', async () => {
  const d = await launch();
  try {
    const bar = await d.type('settings');
    await bar.press('#q', 'Enter');
    const s = await d.win('settings');
    await s.locator('#wander').check({ force: true });
    await s.selectOption('#theme', 'dark');
    await s.selectOption('#character', 'cat');
    await s.locator('#agentRun button[value=deny]').click();
    await until(() => d.file().agentRun === 'deny');
    assert.deepEqual([d.file().wander, d.file().theme, d.file().character], [true, 'dark', 'cat']);
    assert.equal((await d.hit('GET', '/state')).character, 'cat');
  } finally { await d.close(); }
});

test('a demo run switches the models off without saving over your choices', async () => {
  const d = await launch({ voice: true, listen: true }, { DEMO: '1' });
  try {
    const bar = await d.type('settings');
    await bar.press('#q', 'Enter');
    const s = await d.win('settings');
    await until(async () => !(await s.isHidden('#demoNote')));
    assert.equal(await s.isChecked('#voice'), false);
    assert.equal(await s.isDisabled('#voice'), true);
    await s.locator('#wander').check({ force: true });
    await sleep(500);
    assert.deepEqual([d.file().voice, d.file().listen], [true, true]);
  } finally { await d.close(); }
});
