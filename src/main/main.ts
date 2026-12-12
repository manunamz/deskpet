import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, Menu, nativeImage, nativeTheme, screen, session, systemPreferences, shell, Tray, type MenuItemConstructorOptions, type Rectangle } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync, realpathSync, watchFile } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { Alfred } from './alfred/alfred.ts';
import { Body, PET, WIN } from './body.ts';
import { buildPrompt, instructions, runBrain, transcript, type Turn } from './brain.ts';
import { ask, ENGINES, pick } from './models.ts';
import { Bus } from './bus.ts';
import { adopt, DEFAULTS, DEMO, homeDir, oldHomeDir, Store, type Config } from './config.ts';
import { advance, bulk, care, LIFE_VERSION, mood, newLife, RAMPAGE, stage, type CareAction, type Life, type Mood } from './life.ts';
import { hasAlfred, Launcher, SYSTEM, type Action, type Result } from './launcher/launcher.ts';
import { run } from './launcher/sources.ts';
import { Api, type Host, type Status } from './server.ts';
import { Sessions, type Kind } from './sessions.ts';
import { Speech } from './speech.ts';
import { hooksOn, mcpOn, switchHooks, switchMcp } from './claude.ts';
import { atSide, spotNear, TAIL, type Away, type Side, type Spot } from './edge.ts';
import { Tail } from './tuck.ts';
import { findWhisper, RATE, transcribe } from './ears.ts';
import { NaturalVoice, blendOf } from './natural.ts';
import { hush, speak, talking, whenTalking, type Voice } from './voice.ts';
import { careAction, CHARACTER_IDS, characterOf, moodWord, type CharacterId } from '../shared/characters.ts';
import { ANIMATIONS, parseDirections } from '../shared/rig.ts';
import type { Snapshot } from '../renderer/settings.ts';

const HIDDEN = process.env.DESKPET_HIDDEN === '1'; // tests run without showing windows or taking the hotkey
const BAR = { w: 620, h: 500 };
const LOG = { w: 400, h: 460 };
const mac = process.platform === 'darwin';

app.setPath('userData', homeDir());
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // the microphone's audio graph counts as playback
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-transparent-visuals');
if (!app.requestSingleInstanceLock()) app.quit();
else void app.whenReady().then(start);

async function start(): Promise<void> {
  if (mac) app.dock?.hide();
  Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([{ role: 'editMenu' }, { role: 'windowMenu' }]) : null);

  if (!process.env.DESKPET_HOME) adopt(oldHomeDir(), homeDir());
  const store = new Store(homeDir());
  let { config, error: configError } = store.loadConfig();
  nativeTheme.themeSource = config.theme;
  // Each character lives its own life; the one you are not looking at counts as away.
  const lifeFile = (id: CharacterId) => (id === 'sprig' ? 'life.json' : `life-${id}.json`);
  const loadLife = (id: CharacterId): Life => {
    const t = Date.now();
    const l: Life = { ...newLife(t), ...store.read<Life>(lifeFile(id)), version: LIFE_VERSION };
    advance(l, t, { away: true, temper: !!characterOf(id).temper });
    return l;
  };
  let who = config.character;
  let life = loadLife(who);
  const usage = store.read<Record<string, number>>('usage.json') ?? {};
  const history: Turn[] = [];

  const petWin = overlay(WIN.w, WIN.h, { focusable: false });
  const barWin = overlay(BAR.w, BAR.h, mac ? { type: 'panel' } : {});
  const tailWin = overlay(TAIL.w, TAIL.h, { focusable: false });
  let settingsWin: BrowserWindow | null = null; // made when first opened
  const logWin = overlay(LOG.w, LOG.h, { ...(mac ? { type: 'panel' } : {}), resizable: true, minWidth: 260, minHeight: 180 });
  await Promise.all([tailWin.loadFile(join(__dirname, 'tail.html')), logWin.loadFile(join(__dirname, 'log.html')), petWin.loadFile(join(__dirname, 'pet.html')), barWin.loadFile(join(__dirname, 'bar.html'))]);
  const tellTail = (channel: string, ...a: unknown[]) => { if (!tailWin.isDestroyed()) tailWin.webContents.send(`deskpet:${channel}`, ...a); };
  const tell = (channel: string, ...a: unknown[]) => {
    if (!petWin.isDestroyed()) petWin.webContents.send(`deskpet:${channel}`, ...a);
    if (channel === 'character' || channel === 'life') tellTail(channel, ...a);
  };
  const tellBar = (channel: string, ...a: unknown[]) => { if (!barWin.isDestroyed()) barWin.webContents.send(`deskpet:${channel}`, ...a); };

  const tellLog = (channel: string, ...a: unknown[]) => { if (!logWin.isDestroyed()) logWin.webContents.send(`deskpet:${channel}`, ...a); };

  const bus = new Bus();
  const speech = new Speech((b) => tell('bubble', b));
  const body = new Body(petWin, tell, store.read('place.json'));
  const alfred = new Alfred();
  const launcher = new Launcher(() => config, usage, alfred);
  let status: Status = 'idle';
  let thinking: NodeJS.Timeout | undefined;
  let lastMood: Mood = mood(life);
  let lastStage = stage(life);
  let barOpen = false;
  let replyTo: string | null = null;
  let busyUntil = 0;
  let raging = false;
  const left = store.read<{ away: Away; spot: Spot; back: { x: number; y: number } }>('away.json');
  let away: Away = left?.away === 'tucked' || left?.away === 'hidden' ? left.away : 'no';
  let leaving: Away = 'no'; // on its way there
  let back = left?.back ?? { x: body.x, y: body.y };
  const tail = new Tail(tailWin, tellTail, left?.spot ?? spotNear({ x: body.area().x + body.area().width, y: body.area().y + body.area().height * 0.7 }, body.area()));

  // --- Thought stream ---

  let logOpen = false, logMoved = false, logPlacing = false;
  const sessions = new Sessions({
    changed: () => { sendTabs(); showStatus(); noticed(); },
    entry: (id, e) => { if (logOpen) tellLog('log-entry', id, e); },
    needs: (name, asking) => {
      bus.emit('claude.needs', { name });
      noticed();
      if (asking) { wake(); play('startle'); }
      if (asking || !life.asleep) sayLine(asking ? `${name} needs you.` : `${name} is waiting for you.`);
    },
    finished: (name, ms) => {
      bus.emit('claude.finished', { name, ms });
      if (!life.asleep && !raging && !body.dragging) play('cheer');
    },
  });
  const jot = (kind: Kind, text: string) => sessions.note('pet', 'Chat', kind, text);
  // Busiest first, then most recent.
  const tabs = () => [...sessions.all.values()]
    .sort((a, b) => Number(b.activity !== 'idle') - Number(a.activity !== 'idle') || b.aliveAt - a.aliveAt)
    .map(({ id, name, activity }) => ({ id, name, activity }));
  function sendTabs(): void { if (logOpen) tellLog('log-tabs', tabs()); }
  const placeLog = () => {
    if (!logOpen || logMoved || logWin.isDestroyed()) return;
    const a = body.area(), [w, h] = logWin.getSize();
    const half = (PET.w / 2) * Math.min(body.scale, 1.5);
    const left = body.x - half - w;
    const x = left >= a.x ? left : Math.min(a.x + a.width - w, body.x + half);
    const y = Math.max(a.y, Math.min(a.y + a.height - h, body.y - h));
    logPlacing = true;
    logWin.setPosition(Math.round(x), Math.round(y));
    setTimeout(() => { logPlacing = false; }, 60);
  };
  const closeLog = () => { logOpen = false; logWin.hide(); };
  const toggleLog = () => {
    if (logOpen) return closeLog();
    logOpen = true;
    logMoved = false;
    placeLog();
    if (!HIDDEN) logWin.showInactive();
    sendTabs();
    tellLog('log-open', tabs()[0]?.id ?? '');
  };
  body.onPlace = placeLog;
  // Once someone drags it, it stays where they put it.
  logWin.on('will-move', () => { if (!logPlacing) logMoved = true; });

  // --- Pet ---

  const save = () => {
    store.write(lifeFile(who), life);
    store.write('usage.json', usage);
    store.write('place.json', away === 'no' && leaving === 'no' ? { x: body.x, y: body.y } : back);
    store.write('away.json', { away: leaving === 'no' ? away : leaving, spot: tail.spot, back });
  };
  const play = (name: string, times = 1) => {
    busyUntil = Date.now() + ANIMATIONS[name].keyframes.at(-1)!.t * Math.max(1, times);
    tell('animate', ANIMATIONS[name], times);
  };
  /** Small talk. There is no point keeping it for later. */
  const sayLine = (text: string) => { if (away === 'no' && leaving === 'no') petSay(text); };
  const setStatus = (s: Status) => {
    clearTimeout(thinking);
    status = s;
    showStatus();
  };
  // What agents ask for wins; then the launcher; then whatever Claude Code sessions are up to.
  // Sessions only colour the pose: the pet can still nap, wander or rampage through a long build.
  const showStatus = () => {
    const a = sessions.activity;
    const ambient = life.asleep || a === 'idle' ? 'idle' : a === 'needs' ? 'listening' : a;
    tell('status', status !== 'idle' ? status : barOpen || listening ? 'listening' : ambient);
    tell('busy', a !== 'idle');
  };
  const wake = () => {
    if (!life.asleep || away !== 'no' || leaving !== 'no') return;
    life.asleep = false;
    tell('asleep', false);
    play('wake');
    bus.emit('woke');
  };
  const doCare = (a: CareAction) => {
    const wasAsleep = life.asleep;
    wake();
    const outcome = care(life, a, Date.now());
    const me = characterOf(who);
    const animation = outcome === 'done' ? me.care[a].animation : outcome === 'full' ? 'shake' : 'wilt';
    const line = outcome === 'done' ? me.care[a].line : me[outcome];
    const trot = outcome === 'done' ? me.care[a].trot : undefined;
    const finish = () => {
      if (!wasAsleep || a !== 'pet') play(animation);
      if (line) sayLine(line);
    };
    if (trot && away === 'no') {
      const from = body.x, area = body.area();
      const out = from - area.x > area.width / 2 ? -1 : 1;
      const runner = who;
      body.goTo(from + out * (trot < 1 ? 60 : 380), body.y, () => body.goTo(from, body.y, () => { if (who === runner) finish(); }, trot), trot);
    } else finish();
    bus.emit('care', { action: a });
    tick();
  };
  const tick = () => {
    const temper = characterOf(who).temper;
    advance(life, Date.now(), { temper: !!temper });
    const loose = !!temper && config.rampage && away === 'no' && leaving === 'no';
    body.setScale(loose ? bulk(life, body.limit) : 1);
    const furious = loose && life.heat >= RAMPAGE;
    if (furious !== raging) {
      raging = furious;
      bus.emit(raging ? 'rampage.started' : 'rampage.ended');
      if (raging) rampage();
      else { body.halt(); if (away === 'no' && leaving === 'no') petSay(temper?.calmed ?? ''); }
    }
    const m = mood(life), s = stage(life);
    if (m !== lastMood) { bus.emit('mood.changed', { from: lastMood, to: m }); lastMood = m; }
    if (s !== lastStage) {
      bus.emit('stage.changed', { from: characterOf(who).stages[lastStage], to: characterOf(who).stages[s] });
      lastStage = s;
      play('cheer');
      sayLine(`I grew! I'm a ${characterOf(who).stages[s]} now.`);
    }
    const idle = !barOpen && !body.dragging && !body.walking && !speech.showing && status === 'idle';
    if (away !== 'no') life.asleep = true;
    else if (leaving === 'no' && life.asleep && life.energy > 95) wake();
    else if (!life.asleep && life.energy < 12 && !(loose && life.heat > 15) && idle && Date.now() > busyUntil + 30_000) {
      life.asleep = true;
      bus.emit('slept');
    }
    showStatus();
    tell('life', { mood: loose && life.heat > 35 ? 'raging' : m, stage: s, asleep: life.asleep });
  };
  let lastRage = 0;
  let rampageTimer: NodeJS.Timeout | undefined;
  function rampage(): void {
    clearTimeout(rampageTimer);
    if (!raging) return;
    rampageTimer = setTimeout(rampage, 4000 + Math.random() * 4000);
    if (barOpen || listening || body.dragging || body.walking || speech.showing?.kind === 'ask' || status !== 'idle' || Date.now() < busyUntil) return;
    const a = body.area(), rages = characterOf(who).temper?.rages ?? [];
    body.goTo(a.x + Math.random() * a.width, a.y + a.height, () => {
      if (!raging) return;
      play(Math.random() < 0.5 ? 'roar' : 'stomp');
      if (rages.length && Date.now() - lastRage > 60_000) {
        lastRage = Date.now();
        speech.say(rages[Math.floor(Math.random() * rages.length)]);
      }
    }, 3.5);
  }
  let lastComplaint = 0;
  const wander = () => {
    setTimeout(wander, 20_000 + Math.random() * 40_000);
    if (away !== 'no' || leaving !== 'no' || life.asleep || raging || listening || barOpen || body.dragging || body.walking || speech.showing || status !== 'idle' || Date.now() < busyUntil) return;
    const line = characterOf(who).complaints[mood(life)];
    if (line && Date.now() - lastComplaint > 45 * 60_000) {
      lastComplaint = Date.now();
      play('wilt');
      sayLine(line);
    } else if (config.wander && Math.random() < 0.4) {
      body.goTo(body.x + (Math.random() - 0.5) * 500);
    } else {
      play(mood(life) === 'happy' ? characterOf(who).antics[Math.floor(Math.random() * characterOf(who).antics.length)] : 'nod');
    }
  };
  /** Catches up with config.character, whether the menu or the settings file changed it. */
  function become(): void {
    if (config.character === who) return;
    save();
    closeBar();
    hush();
    setStatus('idle');
    who = config.character;
    life = loadLife(who);
    history.length = 0;
    lastMood = mood(life);
    lastStage = stage(life);
    lastComplaint = 0;
    raging = false;
    body.halt();
    tell('stop');
    tell('character', who);
    bus.emit('character.changed', { character: who });
    tick();
    if (!life.asleep) play('wave');
  }
  const feeling = () => raging ? 'rampaging' : moodWord(characterOf(who), mood(life));
  const needs = () => (['water', 'energy', 'joy'] as const).map((n) => `${characterOf(who).needs[n]} ${Math.round(life[n])}`).join(', ');
  const about = () => `${feeling()}; a ${characterOf(who).stages[stage(life)]}; ${needs()} out of 100`;

  // --- Sound: both ways are off until someone turns them on ---

  const natural = new NaturalVoice(store.path('kokoro'), join(__dirname, 'kokoro.py'));
  const warm = () => { if (config.voice && config.naturalVoices) natural.warm(); };
  const quiet = () => { hush(); natural.close(); };
  const aloud = (text: string, wanted = true) => {
    if (!config.voice || !wanted || listening) return;
    const mine = config.voices[who], own = characterOf(who).voice;
    const blend = mine && blendOf(mine.name);
    let v: Voice = own;
    if (raging) v = { ...own, mac: ['Bad News', 180], natural: own.natural && { ...own.natural, speed: 0.85, pitch: 0.72 } };
    else if (blend) v = { ...own, natural: { blend, speed: mine.speed, pitch: mine.pitch } };
    else if (mine) v = { ...own, mac: [mine.name, mine.rate ?? own.mac[1]], natural: undefined };
    speak(text, v, config.naturalVoices ? natural : undefined);
  };
  whenTalking((on) => tell('talking', on));
  speech.hold = talking;

  let listening = false;
  const ears = () => {
    const bin = findWhisper(config.whisper.command);
    const model = isAbsolute(config.whisper.model) ? config.whisper.model : store.path(config.whisper.model);
    return bin && existsSync(model) ? { bin, model } : null;
  };
  const toggleListen = async () => {
    if (!config.listen) return;
    comeOut();
    if (listening) return tell('mic', 'stop');
    if (!ears()) return void petSay('I have no ears yet. The README says how to install Whisper.', { emotion: 'worried' });
    if (mac && !HIDDEN && !await systemPreferences.askForMediaAccess('microphone')) return void petSay('macOS will not let me use the microphone. See Privacy & Security in System Settings.', { emotion: 'worried' });
    if (!config.listen || listening) return;
    hush();
    closeBar();
    wake();
    listening = true;
    bus.emit('listening.started');
    showStatus();
    tell('mic', 'start');
  };
  const heard = async (pcm: Uint8Array | null, problem?: string, quietly = false) => {
    if (!listening) return;
    listening = false;
    bus.emit('listening.ended');
    tell('mic', 'off');
    showStatus();
    if (problem) return void petSay(`I can't hear: ${problem}`, { emotion: 'worried' });
    const e = ears();
    if (!pcm && !quietly && config.listen) return void petSay("I didn't hear anything.", { voice: false });
    if (!pcm || !e || !config.listen || pcm.byteLength > RATE * 2 * 35) return;
    const before = status;
    setStatus('thinking');
    const said = await transcribe(e.bin, e.model, Buffer.from(pcm)).catch((err: Error) => { petSay(err.message, { emotion: 'worried' }); return null; });
    if (status === 'thinking') setStatus(before);
    if (said === null) return;
    if (!said) return void petSay("I didn't catch that.", { voice: false });
    // Speech only ever chats. A misheard word must not be able to run anything.
    speech.say(`“${said}”`, { id: 'heard' });
    await chat(said);
  };
  const setListen = (on: boolean) => {
    setConfig({ listen: on });
    if (!on && listening) tell('mic', 'cancel');
    tell('can-listen', on);
    bindHotkey();
    if (on && !ears()) petSay('Happy to listen, but I need Whisper first. The README says how.', { emotion: 'worried' });
  };
  // The only thing any window may ever ask for is sound, for the pet, while it is listening.
  session.defaultSession.setPermissionRequestHandler((wc, permission, done, details) => {
    const types = (details as { mediaTypes?: string[] }).mediaTypes ?? [];
    done(permission === 'media' && wc === petWin.webContents && listening && config.listen && types.every((t) => t === 'audio'));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission) => permission === 'media' && wc === petWin.webContents && listening && config.listen);

  // --- Tucked away ---

  speech.changed = () => noticed();
  let tray: Tray | null = null;
  let icons: { plain: string; dotted: string } | null = null;
  /** Something to say, or a session that needs its human, while nobody can see the pet. */
  const waiting = () => away !== 'no' && (speech.waiting > 0 || sessions.activity === 'needs');
  function noticed(): void {
    tellTail('waiting', waiting());
    if (HIDDEN || !icons) return;
    if (!config.menuBar) { tray?.destroy(); tray = null; return; }
    const image = nativeImage.createEmpty();
    image.addRepresentation({ scaleFactor: 2, width: 44, height: 44, dataURL: waiting() ? icons.dotted : icons.plain });
    if (mac) image.setTemplateImage(true);
    if (!tray) {
      tray = new Tray(image);
      if (mac) for (const e of ['click', 'right-click'] as const) tray.on(e as 'click', () => tray?.popUpContextMenu(Menu.buildFromTemplate(menu())));
    } else tray.setImage(image);
    tray.setToolTip(`${characterOf(who).name}${away === 'no' ? '' : waiting() ? ' has something for you' : ' is napping'}`);
    if (!mac) tray.setContextMenu(Menu.buildFromTemplate(menu()));
  }
  function present(): void {
    if (!HIDDEN) {
      if (away === 'no') petWin.showInactive(); else petWin.hide();
      if (away === 'tucked') { tail.settle(); tailWin.showInactive(); } else tailWin.hide();
    }
    noticed();
  }
  const placeTail = (o: { side?: Side; y?: number }) => {
    const a = tail.area();
    tail.put(spotNear({ x: tail.spot.x, y: o.y === undefined ? tail.spot.y : a.y + o.y * a.height }, a, o.side ?? tail.spot.side));
    save();
  };
  const otherSide = (): Side => (tail.spot.side === 'left' ? 'right' : 'left');
  let trip = 0; // a newer one calls off the steps left of an older one
  const inward = () => (tail.spot.side === 'left' ? 1 : -1);
  /** Another screen right past the edge would show the pet sliding onto it, so there it fades instead. */
  const crowded = () => {
    const p = { x: tail.spot.x - inward() * 60, y: tail.spot.y };
    return screen.getAllDisplays().some(({ bounds: b }) => p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height);
  };
  function tuck(to: 'tucked' | 'hidden', o: { side?: Side; y?: number } = {}, placed = false): void {
    if (o.side || o.y !== undefined) placeTail(o);
    if (away !== 'no') { away = to; present(); return save(); }
    if (leaving !== 'no') return;
    leaving = to;
    const mine = ++trip;
    /** Only while this trip is still on. */
    const still = (fn: () => void) => () => { if (trip === mine && leaving !== 'no') fn(); };
    if (listening) tell('mic', 'cancel');
    closeBar();
    quietly();
    tick();
    if (!placed) back = { x: body.x, y: body.y };
    const gone = still(() => {
      away = leaving;
      leaving = 'no';
      life.asleep = true;
      bus.emit('tucked', { to: away });
      present();
      if (away === 'tucked') tellTail('enter');
      tick();
      save();
    });
    if (to === 'hidden') return gone();
    const off = still(() => {
      tell('emotion', 'sleepy', 10_000);
      if (crowded()) { tell('faded', true); setTimeout(gone, 600); } else body.stroll(tail.spot.x - inward() * (PET.w / 2 + 20), gone);
    });
    const yawn = still(() => {
      tell('stop');
      play('yawn');
      setTimeout(off, 2000);
    });
    // Whatever gets in the way, it ends up in bed.
    setTimeout(gone, 14_000);
    if (placed) return yawn();
    const a = body.area();
    // Straight out to the side, so the tail ends up at the height the pet was standing. Unless told where.
    const s = o.y === undefined ? spotNear({ x: body.x, y: body.y - TAIL.h / 2 }, a, tail.spot.side) : tail.spot;
    tail.put(s);
    const y = o.y === undefined ? body.y : s.y + TAIL.h / 2;
    body.goTo(s.x, y, yawn, Math.max(1.3, Math.hypot(s.x - body.x, y - body.y) / 110 / 5));
  }
  function quietly(): void { hush(); speech.pause(true); }
  /** Called off on the way: it stays where it is. */
  function stay(): void {
    if (leaving === 'no') return;
    leaving = 'no';
    trip++;
    body.halt();
    body.settle();
    tell('faded', false);
    wake();
    speech.pause(false);
    tick();
  }
  function comeOut(): void {
    if (leaving !== 'no') { stay(); body.goTo(back.x, back.y, undefined, 2); }
    if (away === 'no') return;
    const was = away, mine = ++trip;
    away = 'no';
    const up = () => {
      if (trip !== mine) return;
      body.settle();
      wake();
      const far = Math.hypot(back.x - body.x, back.y - body.y);
      if (was === 'tucked') setTimeout(() => { if (trip === mine && !body.dragging && !barOpen) body.goTo(back.x, back.y, undefined, Math.max(1.3, far / 110 / 5)); }, 1200);
      speech.pause(false);
    };
    tell('faded', false);
    bus.emit('untucked');
    if (was === 'tucked') {
      const a = body.x = tail.spot.x - (crowded() ? 0 : inward() * (PET.w / 2 + 20));
      body.y = tail.spot.y + TAIL.h / 2;
      const edge = tail.spot.x + inward() * 60;
      if (a === tail.spot.x) { body.settle(); present(); up(); } else { body.place(); present(); body.stroll(edge, up); }
    } else { body.x = back.x; body.y = back.y; body.settle(); present(); up(); }
    tick();
    save();
  }

  // --- Talking ---

  const petSay = (text: string, o: { from?: string; voice?: boolean; emotion?: string; animation?: string } = {}) => speech.say(text, {
    from: o.from,
    onShow: () => {
      if (o.emotion) tell('emotion', o.emotion, 8000);
      if (o.animation) play(o.animation);
      aloud(text, o.voice);
    },
  });
  const remember = (who: Turn['who'], text: string) => {
    history.push({ who, text });
    if (history.length > 20) history.shift();
  };
  const chat = async (text: string) => {
    if (!text.trim()) return openBar('chat');
    comeOut();
    wake();
    warm();
    remember('user', text);
    jot('you', text);
    const attended = api.attended;
    bus.emit('user.message', { text });
    if (attended) {
      setStatus('thinking');
      thinking = setTimeout(() => { setStatus('idle'); petSay('Nobody answered. My agent may have wandered off.', { emotion: 'worried' }); }, 120_000);
      return;
    }
    const model = pick(config.modelEngine, config.modelName, process.env, DEMO);
    if (!config.brain && !model) {
      petSay(`No agent is connected, so ${characterOf(who).disconnected}. Pick a model in Settings, or connect an agent.`, { emotion: 'worried' });
      return;
    }
    setStatus('thinking');
    const asked = who, c = characterOf(who);
    try {
      const raw = config.brain
        ? await runBrain(config.brain.command, buildPrompt(c, about(), history), homeDir(), config.brain.timeoutSeconds * 1000)
        : await ask(model!.engine, model!.model, { system: instructions(c, about()), prompt: transcript(c, history), timeoutMs: 90_000 });
      if (who !== asked) return;
      const d = parseDirections(raw);
      remember('pet', d.text);
      jot('said', d.text);
      speech.answer('heard', null); // the echo of what was said makes way
      petSay(d.text || '…', d);
    } catch (e) {
      petSay(`My brain tripped: ${(e as Error).message}`, { emotion: 'worried' });
    } finally { setStatus('idle'); }
  };

  // --- Launcher ---

  const act = async (a: Action, byUser = true): Promise<void> => {
    // Asking something of the pet itself fetches it.
    if (byUser && (a.type === 'care' || a.type === 'taunt' || a.type === 'say' || a.type === 'system' && SYSTEM[a.name].confirm || a.type === 'pet' && (a.name === 'status' || a.name === 'home'))) comeOut();
    switch (a.type) {
      case 'open': {
        const problem = process.platform === 'linux' && a.path.endsWith('.desktop') ? await launchDesktop(a.path) : await shell.openPath(a.path);
        if (problem) petSay(problem, { emotion: 'worried' });
        return;
      }
      case 'reveal': return shell.showItemInFolder(a.path);
      case 'url': if (/^(https?|dict):/i.test(a.url)) await shell.openExternal(a.url); return;
      case 'copy': clipboard.writeText(a.text); sayLine('Copied.'); return;
      case 'say': petSay(a.text.slice(0, 1200), { voice: false }); return;
      case 'care': return doCare(a.care);
      case 'taunt':
        if (!characterOf(who).temper) return;
        wake();
        life.heat = Math.min(100, life.heat + 30);
        play('stomp');
        return tick();
      case 'become': setConfig({ character: a.character }); return become();
      case 'chat': return chat(a.text);
      case 'fill': return;
      case 'command': bus.emit('command.invoked', { id: a.id, arg: a.arg }); play('nod'); return;
      case 'alfred': await run('osascript', ['-e', 'on run argv', '-e', 'tell application id "com.runningwithcrayons.Alfred" to search (item 1 of argv)', '-e', 'end run', '--', a.query]); return;
      case 'system': {
        const s = SYSTEM[a.name];
        const argv = mac ? s.mac : s.linux;
        if (!argv) return;
        if (s.confirm && await speech.ask(`${s.title}? This cannot be undone.`, { choices: ['Cancel', s.title] }) !== s.title) return;
        await run(argv[0], argv.slice(1), { timeout: 60_000 });
        return;
      }
      case 'workflow': {
        const before = status;
        setStatus('working');
        await alfred.perform(a.job, {
          copy: (t) => { clipboard.writeText(t); sayLine('Copied.'); },
          say: (t) => { if (t.trim()) petSay(t.trim().slice(0, 1200), { voice: false }); },
          open: async (args) => { await run('open', args, { timeout: 20_000 }); },
        });
        setStatus(before === 'working' ? 'idle' : before);
        return;
      }
      case 'script': {
        const how = config.scriptFilters[a.filter]?.run ?? 'open';
        if (how === 'copy') { clipboard.writeText(a.arg); sayLine('Copied.'); }
        else if (how === 'say') petSay(a.arg);
        else if (Array.isArray(how)) await run(how[0], [...how.slice(1), a.arg], { timeout: 60_000 });
        else await act(/^https?:/i.test(a.arg) ? { type: 'url', url: a.arg } : { type: 'open', path: a.arg });
        return;
      }
      case 'shell': {
        const before = status;
        setStatus('working');
        const { out, code } = await runShell(a.command);
        setStatus(before === 'working' ? 'idle' : before);
        petSay(out.trim().slice(0, 1200) || (code === 0 ? 'Done.' : `Exited with ${code}.`), { voice: false, emotion: code === 0 ? 'happy' : 'worried' });
        return;
      }
      case 'pet': {
        if (a.name === 'talk') openBar('chat');
        else if (a.name === 'status') sayLine(`I'm ${feeling()}. My ${needs()}. A ${characterOf(who).stages[stage(life)]}, ${Math.floor((Date.now() - life.bornAt) / 86400_000)} days old.`);
        else if (a.name === 'tuck') tuck('tucked');
        else if (a.name === 'untuck') comeOut();
        else if (a.name === 'hide') tuck('hidden');
        else if (a.name === 'tail') { placeTail({ side: otherSide() }); if (away === 'tucked') tellTail('enter'); else sayLine(`I'll nap on the ${tail.spot.side}, then.`); }
        else if (a.name === 'log') toggleLog();
        else if (a.name === 'home') { wake(); body.home(); }
        else if (a.name === 'wander') { setConfig({ wander: !config.wander }); sayLine(config.wander ? 'Off I go, then.' : 'Staying put.'); }
        else if (a.name === 'settings') openSettings();
        else if (a.name === 'quit') app.quit();
      }
    }
  };
  const runResult = async (id: string, alt: boolean) => {
    const r = launcher.get(id);
    if (!r) return;
    launcher.used(r.id);
    bus.emit('launcher.ran', { id: r.id, title: r.title });
    await act(alt && r.alt ? r.alt : r.action);
  };
  const agentRun: Host['run'] = async (id, from, signal) => {
    const r = launcher.get(id);
    if (!r) return { ran: false, reason: 'unknown id; search first' };
    const free = ['care', 'fill', 'command'].includes(r.action.type);
    const risky = r.action.type === 'shell' || r.action.type === 'script' || r.action.type === 'workflow' || r.action.type === 'system';
    if (!free) {
      if (config.agentRun === 'deny') return { ran: false, reason: 'the user has turned this off' };
      if (config.agentRun === 'ask' || risky) {
        const what = describe(r);
        // Never ask someone to approve something they cannot see all of.
        if (what.length > 220 || /[\p{Cc}\p{Cf}]/u.test(what)) return { ran: false, reason: 'too long or unusual to show the user for approval' };
        wake();
        const answer = await speech.ask(`${from} wants to ${what}`, { choices: ['No', 'Allow'], timeoutMs: 60_000, signal });
        if (answer !== 'Allow') return { ran: false, reason: 'declined' };
      }
    }
    void act(r.action, false).catch((e) => petSay(String(e)));
    bus.emit('launcher.ran', { id: r.id, title: r.title, by: from });
    return { ran: true };
  };

  // --- Bar ---

  function openBar(mode: 'search' | 'chat' | 'reply', prompt = ''): void {
    stay();
    body.halt();
    wake();
    const { x: cx, top, bottom, a, overlap } = near();
    const giant = away === 'no' && body.scale > 1.5;
    const above = giant || top - BAR.h >= a.y || top - a.y > a.y + a.height - bottom;
    const y = giant ? a.y + Math.max(0, a.height - BAR.h) / 2 : above ? Math.max(a.y, top - BAR.h + overlap) : Math.max(a.y, Math.min(a.y + a.height - BAR.h, bottom));
    const x = Math.max(a.x + 8, Math.min(a.x + a.width - BAR.w - 8, cx - BAR.w / 2));
    barWin.setBounds({ x: Math.round(x), y: Math.round(y), width: BAR.w, height: BAR.h });
    tellBar('open', { mode, prompt, name: characterOf(who).name, glyph: characterOf(who).glyph, above, tail: giant ? null : Math.round(cx - x) });
    if (!barOpen) bus.emit('bar.opened', { mode });
    barOpen = true;
    if (!HIDDEN) { barWin.show(); barWin.focus(); }
    showStatus();
    play('hop');
    void launcher.refresh();
  }
  /** What the bar opens next to: the pet, its tail while it naps, or the menu bar icon while it's hidden. */
  function near(): { x: number; top: number; bottom: number; a: Rectangle; overlap: number } {
    if (away === 'tucked') return { x: tail.spot.x, top: tail.spot.y - TAIL.h / 2, bottom: tail.spot.y + TAIL.h / 2, a: tail.area(), overlap: 0 };
    const icon = away === 'hidden' ? tray?.getBounds() : undefined;
    if (icon?.width) return { x: icon.x + icon.width / 2, top: icon.y, bottom: icon.y + icon.height, a: screen.getDisplayMatching(icon).workArea, overlap: 0 };
    // Hidden with no icon to point at: where it went to bed from.
    const p = away === 'hidden' ? back : body;
    return { x: p.x, top: p.y - PET.h, bottom: p.y, a: screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) }).workArea, overlap: 20 };
  }
  function closeBar(): void {
    if (!barOpen) return;
    barOpen = false;
    replyTo = null;
    barWin.hide();
    showStatus();
    bus.emit('bar.closed');
  }
  const toggleBar = () => { if (barOpen) closeBar(); else openBar('search'); };
  barWin.setAlwaysOnTop(true, 'pop-up-menu'); // above the pet, however big it gets
  barWin.on('blur', () => { if (!HIDDEN) closeBar(); });

  // --- Settings ---

  function setConfig(patch: Partial<Config>): void {
    // A file that failed to parse is the user's to fix; do not overwrite it.
    config = { ...config, ...patch };
    // A demo has its models switched off for the run only; that is not saved over your choices.
    if (!configError && !DEMO) store.write('config.json', config);
    tellSettings();
  }
  const bindHotkey = () => {
    if (HIDDEN) return;
    globalShortcut.unregisterAll();
    const won = config.hotkeys.find((k) => { try { return globalShortcut.register(k, toggleBar); } catch { return false; } });
    if (!won) petSay('Every hotkey I know is taken. Pick one in settings, or click me twice.');
    else if (won !== config.hotkeys[0]) sayLine(`${config.hotkeys[0]} is taken, so I'm on ${won}.`);
    if (config.listen) {
      let bound = false;
      try { bound = globalShortcut.register(config.listenHotkey, () => void toggleListen()); } catch { /* not a key */ }
      if (!bound) sayLine(`${config.listenHotkey} is taken, so press my microphone button to talk.`);
    }
  };
  const keyed = (c: Config) => [...c.hotkeys, c.listen, c.listenHotkey].join();
  /** Catches up with settings changed from anywhere. */
  function settle(was: Config): void {
    become();
    tick();
    if (keyed(config) !== keyed(was)) bindHotkey();
    tell('can-listen', config.listen);
    if (!config.listen && listening) tell('mic', 'cancel');
    if (!config.voice) quiet();
    if (config.menuBar !== was.menuBar) noticed();
    nativeTheme.themeSource = config.theme;
    tellSettings();
  }
  watchFile(store.path('config.json'), { interval: 2000 }, () => {
    const was = config;
    const next = store.loadConfig();
    configError = next.error;
    tellSettings();
    if (next.error) return void petSay(`I can't read my settings: ${next.error}`, { emotion: 'worried' });
    config = next.config;
    settle(was);
  });

  // --- Settings window ---

  // The MCP server and hooks are this checkout's scripts, plugged into Claude Code here and nowhere else.
  const cli = join(app.getAppPath(), 'bin/deskpet.mjs');
  const folder = !app.isPackaged && existsSync(cli) ? app.getAppPath() : null;
  const snapshot = (): Snapshot => ({
    config, error: configError ?? null, alfred: hasAlfred(), natural: natural.installed, whisper: !!ears(),
    characters: CHARACTER_IDS.map((id) => ({ id, name: characterOf(id).name, species: characterOf(id).species, temper: !!characterOf(id).temper })),
    claude: { folder: folder && folder.replace(homedir(), '~'), mcp: !!folder && mcpOn(folder), hooks: !!folder && hooksOn(folder) }, demo: DEMO,
    model: { engines: Object.fromEntries(Object.entries(ENGINES).map(([k, e]) => [k, e.title])), picked: pick(config.modelEngine, config.modelName, process.env, DEMO), env: process.env.MODEL_ENGINE ?? null, brain: !!config.brain },
  });
  function tellSettings(): void { if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('deskpet:settings', snapshot()); }
  function openSettings(): void {
    if (!settingsWin || settingsWin.isDestroyed()) {
      settingsWin = new BrowserWindow({
        width: 600, height: 760, minWidth: 460, minHeight: 360, show: false, title: 'Deskpet Settings', fullscreenable: false,
        backgroundColor: nativeTheme.shouldUseDarkColors ? '#1d2a30' : '#fffaf0',
        webPreferences: { preload: join(__dirname, 'preload.cjs') },
      });
      settingsWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      settingsWin.webContents.on('will-navigate', (e) => e.preventDefault());
      settingsWin.once('ready-to-show', () => { if (!HIDDEN) settingsWin?.show(); });
      void settingsWin.loadFile(join(__dirname, 'settings.html'));
    } else if (!HIDDEN) settingsWin.show();
    if (HIDDEN) return;
    app.focus({ steal: true });
    settingsWin.focus();
  }
  ipcMain.handle('deskpet:settings', snapshot);
  ipcMain.handle('deskpet:settings-set', (_e, patch: Partial<Config>) => {
    const was = config;
    const models = ['voice', 'naturalVoices', 'listen', 'brain', 'modelEngine', 'modelName'];
    const allowed = Object.fromEntries(Object.entries(patch ?? {}).filter(([k]) => Object.hasOwn(DEFAULTS, k) && !(DEMO && models.includes(k))));
    setConfig(allowed);
    if (config.voice && !was.voice) petSay('Hello! Can you hear me?');
    if (config.listen && !was.listen && !ears()) petSay('Happy to listen, but I need Whisper first. The README says how.', { emotion: 'worried' });
    settle(was);
    return snapshot();
  });
  ipcMain.handle('deskpet:connect', async (_e, what: 'mcp' | 'hooks', on: boolean) => {
    const problem = !folder ? 'Only a checkout of Deskpet can do this.' : await (what === 'mcp' ? switchMcp : switchHooks)(!!on, folder, cli);
    return { snapshot: snapshot(), problem };
  });
  ipcMain.on('deskpet:settings-file', () => void shell.openPath(store.path('config.json')));
  ipcMain.handle('deskpet:start-over', async () => {
    const name = characterOf(who).name;
    if (!HIDDEN) {
      const { response } = await dialog.showMessageBox(settingsWin!, { type: 'warning', message: `Start ${name} over?`, detail: `${name} goes back to being new, and forgets how big it grew. The other pets keep theirs.`, buttons: ['Cancel', 'Start over'], defaultId: 0, cancelId: 0 });
      if (response !== 1) return false;
    }
    life = newLife(Date.now());
    save();
    tick();
    petSay('Hello! I feel brand new.');
    return true;
  });

  // --- Agents ---

  const api = new Api({
    bus, speech, commands: launcher.commands, toggleBar, toggleLog,
    tuck: (to, o) => { if (to === 'no') comeOut(); else tuck(to, o); },
    log: (from, kind, text) => sessions.note(`agent:${from}`, from, kind as Kind, text),
    claude: (e) => { if (config.claude) void sessions.hook(e); },
    state: () => ({
      name: characterOf(who).name, character: who, species: characterOf(who).species, mood: mood(life), stage: characterOf(who).stages[stage(life)], asleep: life.asleep, status,
      needs: { water: Math.round(life.water), energy: Math.round(life.energy), joy: Math.round(life.joy) },
      feeling: feeling(), size: Number(body.scale.toFixed(2)), rampaging: raging, needNames: characterOf(who).needs,
      care: Object.entries(characterOf(who).care).map(([action, c]) => ({ action, verb: c.verb, about: c.title })),
      position: where(), away, barOpen, saying: speech.showing?.text ?? null, cursor: bus.last,
    }),
    say: (o) => {
      wake();
      if (status === 'thinking') setStatus('idle');
      speech.answer('heard', null);
      if (o.done === undefined) { remember('pet', o.text); sessions.note(`agent:${o.from}`, o.from, 'said', o.text); }
      return speech.say(o.text, {
        id: o.id, append: o.append, done: o.done, from: o.from,
        onShow: () => {
          if (o.emotion) tell('emotion', o.emotion, 8000);
          if (o.animation) play(o.animation);
          if (o.done === undefined) aloud(o.text, o.voice);
        },
      });
    },
    animate: (a, o) => { wake(); busyUntil = Date.now() + a.keyframes.at(-1)!.t * Math.max(1, o.times); tell('animate', a, o.times); },
    stop: () => { body.halt(); busyUntil = 0; tell('stop'); },
    pose: (p, ms) => { wake(); busyUntil = Date.now() + ms; tell('pose', p, ms); },
    emotion: (n, ms) => tell('emotion', n, ms),
    status: (s) => { wake(); setStatus(s); },
    move: (x, y) => { if (away !== 'no' || leaving !== 'no') return; wake(); const a = body.area(); body.goTo(a.x + x * a.width, y === undefined ? undefined : a.y + y * a.height); },
    care: (word) => {
      const a = careAction(characterOf(who), word);
      if (a) doCare(a);
      return !!a;
    },
    search: async (q) => { await launcher.refresh(); return launcher.search(q, 20, false); },
    run: agentRun,
  }, store.token());
  const port = await api.listen(config.port);
  store.write('connection.json', { port, pid: process.pid });
  function where() {
    const a = body.area();
    return { x: Number(((body.x - a.x) / a.width).toFixed(3)), y: Number(((body.y - a.y) / a.height).toFixed(3)) };
  }

  // --- Windows talking back ---

  const on = (channel: string, fn: (...a: any[]) => void) => ipcMain.on(`deskpet:${channel}`, (_e, ...a) => fn(...a));
  on('hit', (over: boolean) => { if (mac) petWin.setIgnoreMouseEvents(!over, { forward: true }); });
  on('bubble-rect', (r) => body.setBubble(r));
  let dragFrom = { x: body.x, y: body.y };
  on('drag', (go: boolean) => {
    if (go) { stay(); trip++; wake(); dragFrom = { x: body.x, y: body.y }; return body.startDrag(); }
    const c = screen.getCursorScreenPoint(), d = screen.getDisplayNearestPoint(c);
    body.endDrag();
    bus.emit('user.dragged', where());
    // Pushed against the side of the screen: off to bed.
    if (atSide(c, d.bounds) && body.scale <= 1.5) {
      tail.put(spotNear(c, d.workArea));
      back = dragFrom;
      tuck('tucked', {}, true);
    }
    save();
  });
  on('petted', () => { stay(); if (life.asleep) wake(); else doCare('pet'); bus.emit('user.petted'); });
  on('open', toggleBar);
  on('log-toggle', toggleLog);
  on('listen', () => void toggleListen());
  on('heard', (pcm: Uint8Array | null, problem?: string, quietly?: boolean) => void heard(pcm, problem, quietly));
  on('log-close', closeLog);
  on('answer', (id: string, answer: string | null) => speech.answer(id, answer));
  on('dismiss', () => { speech.dismiss(); hush(); });
  on('reply', () => { const b = speech.showing; if (b?.kind === 'ask') { openBar('reply', b.text); replyTo = b.id; } });
  on('menu', () => Menu.buildFromTemplate(menu()).popup({ window: petWin }));
  on('tail-hit', (over: boolean) => { if (mac) tailWin.setIgnoreMouseEvents(!over, { forward: true }); });
  on('tail-drag', (go: boolean) => { if (go) tail.startDrag(); else { tail.endDrag(); save(); } });
  on('tail-click', () => comeOut());
  on('tail-menu', () => Menu.buildFromTemplate(menu()).popup({ window: tailWin }));
  on('icon', (plain: string, dotted: string) => { icons = { plain, dotted }; noticed(); });
  on('close', closeBar);
  on('run', (id: string, alt: boolean) => { closeBar(); void runResult(id, alt).catch((e) => petSay(String(e))); });
  on('submit', (text: string) => {
    const id = replyTo;
    closeBar();
    if (id) speech.answer(id, text); else void chat(text);
  });
  ipcMain.handle('deskpet:log-entries', (_e, id: string) => sessions.all.get(id)?.entries ?? []);
  ipcMain.handle('deskpet:search', (_e, q: string) => launcher.search(q));
  ipcMain.handle('deskpet:icon', async (_e, path: string) => {
    if (mac && /\.(app|png|jpe?g|icns)$/i.test(path)) {
      // getFileIcon gives apps a placeholder; Quick Look does not, once symlinks like Safari's are resolved.
      try { return (await nativeImage.createThumbnailFromPath(realpathSync(path), { width: 64, height: 64 })).toDataURL(); } catch { /* fall through */ }
    }
    try { return (await app.getFileIcon(path, { size: 'normal' })).toDataURL(); } catch { return null; }
  });
  function menu(): MenuItemConstructorOptions[] {
    const item = (label: string, a: Action): MenuItemConstructorOptions => ({ label, click: () => void act(a) });
    return [
      { label: `${characterOf(who).name} is ${feeling()}`, enabled: false }, { type: 'separator' },
      ...(['water', 'sun', 'pet', 'play'] as const).map((c) => item(characterOf(who).care[c].title, { type: 'care', care: c })),
      { type: 'separator' }, { label: 'Search…', click: () => openBar('search') }, { label: 'Talk…', click: () => openBar('chat') }, item('Thought stream', { type: 'pet', name: 'log' }), item('Go home', { type: 'pet', name: 'home' }),
      { type: 'separator' },
      ...(away === 'no' ? [item('Tuck away', { type: 'pet', name: 'tuck' })] : [item(`Bring ${characterOf(who).name} back`, { type: 'pet', name: 'untuck' })]),
      ...(away === 'tucked' ? [item(`Move to the ${otherSide()} side`, { type: 'pet', name: 'tail' })] : []),
      ...(away === 'hidden' ? [item('Show just the tail', { type: 'pet', name: 'tuck' })] : [item('Hide completely', { type: 'pet', name: 'hide' })]),
      { type: 'separator' },
      { label: 'Character', submenu: CHARACTER_IDS.map((id) => ({ label: `${characterOf(id).name} (${characterOf(id).species})`, type: 'radio', checked: id === who, click: () => void act({ type: 'become', character: id }) })) },
      ...(characterOf(who).temper ? [
        { label: 'Allow rampages', type: 'checkbox' as const, checked: config.rampage, click: () => { setConfig({ rampage: !config.rampage }); tick(); } },
        item(characterOf(who).temper!.taunt, { type: 'taunt' }),
      ] : []),
      { label: 'Menu bar icon', type: 'checkbox', checked: config.menuBar, click: () => { setConfig({ menuBar: !config.menuBar }); noticed(); } },
      { label: 'Wander', type: 'checkbox', checked: config.wander, click: () => setConfig({ wander: !config.wander }) },
      { label: 'Speak aloud', type: 'checkbox', checked: config.voice, click: () => { setConfig({ voice: !config.voice }); if (config.voice) petSay('Hello! Can you hear me?'); else quiet(); } },
      { label: 'Listen to me (microphone)', type: 'checkbox', checked: config.listen, click: () => setListen(!config.listen) },
      item('Settings…', { type: 'pet', name: 'settings' }), { type: 'separator' }, item('Quit', { type: 'pet', name: 'quit' }),
    ];
  }

  app.on('second-instance', toggleBar);
  app.on('will-quit', () => { globalShortcut.unregisterAll(); quiet(); save(); });
  for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => app.quit());
  for (const e of ['display-metrics-changed', 'display-removed'] as const) screen.on(e as 'display-removed', () => { body.settle(); tail.settle(); });

  if (away !== 'no') speech.pause(true);
  present();
  if (mac) for (const w of [petWin, tailWin]) w.setIgnoreMouseEvents(true, { forward: true });
  tell('character', who);
  tell('can-listen', config.listen);
  body.place();
  tick();
  setInterval(tick, 20_000);
  setInterval(save, 60_000);
  setTimeout(wander, 20_000);
  if (configError) petSay(`I can't read my settings, so I'm using defaults: ${configError}`, { emotion: 'worried' });
  bindHotkey();
  void launcher.refresh(true);
  if (!life.asleep) play('wave');
}

function overlay(width: number, height: number, extra: Electron.BrowserWindowConstructorOptions): BrowserWindow {
  const w = new BrowserWindow({
    width, height, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false,
    maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, roundedCorners: false, ...extra,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), backgroundThrottling: false },
  });
  w.setAlwaysOnTop(true, 'floating');
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  return w;
}

function launchDesktop(path: string): Promise<string> {
  return new Promise((res) => {
    const child = spawn('gio', ['launch', path], { detached: true, stdio: 'ignore' });
    child.on('error', () => res('I need gio (from glib) to open apps.'));
    child.on('spawn', () => { child.unref(); res(''); });
  });
}

function runShell(command: string): Promise<{ out: string; code: number | null }> {
  return new Promise((res) => {
    const child = spawn(process.env.SHELL || '/bin/sh', ['-lc', command], { cwd: homedir(), stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 });
    let out = '';
    const take = (d: Buffer) => { if (out.length < 8000) out += d; };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    child.on('error', (e) => res({ out: e.message, code: 1 }));
    child.on('close', (code) => res({ out: out.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''), code }));
  });
}

function describe(r: Result): string {
  const a = r.action;
  switch (a.type) {
    case 'shell': return `run: ${a.command}`;
    case 'open': return `open ${a.path}`;
    case 'reveal': return `show ${a.path}`;
    case 'url': return `open ${a.url}`;
    case 'copy': return `copy: ${a.text}`;
    case 'say': return `${r.title}: ${a.text}`;
    case 'alfred': return `ask Alfred for: ${a.query}`;
    case 'workflow': return `run the Alfred workflow ${a.name}: ${r.title}${a.job.arg ? ` (${a.job.arg})` : ''}`;
    default: return r.title;
  }
}
