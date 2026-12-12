import type { Config } from '../main/config.ts';

export interface Snapshot {
  config: Config;
  /** Set when the settings file did not parse; nothing is saved until it is fixed. */
  error: string | null;
  characters: { id: string; name: string; species: string; temper: boolean }[];
  alfred: boolean;
  natural: boolean;
  whisper: boolean;
  claude: { folder: string | null; mcp: boolean; hooks: boolean };
  /** Running with `DEMO=1`: no models, so sound stays off. */
  demo: boolean;
  model: { engines: Record<string, string>; picked: { engine: string; model: string } | null; env: string | null; brain: boolean };
}

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const SWITCHES = ['wander', 'menuBar', 'rampage', 'voice', 'naturalVoices', 'listen', 'alfred', 'claude'] as const;
let now: Snapshot;

function show(s: Snapshot): void {
  now = s;
  const c = s.config;
  const pick = $<HTMLSelectElement>('#character');
  pick.replaceChildren(...s.characters.map((k) => new Option(`${k.name} (${k.species})`, k.id)));
  pick.value = c.character;
  for (const k of SWITCHES) $<HTMLInputElement>(`#${k}`).checked = c[k];
  const fiery = s.characters.find((k) => k.id === c.character)?.temper ?? false;
  $('#rampageRow').classList.toggle('off', !fiery);
  $('#rampageNote').textContent = fiery ? 'A neglected one may outgrow its window' : 'Only for characters with a temper';
  $('#naturalNote').textContent = s.natural ? 'Installed' : 'Not installed. Run deskpet voices install';
  $('#listenNote').textContent = s.whisper ? 'Only while you hold its button or the hotkey' : 'Needs Whisper first; the README says how';
  $('#alfredNote').textContent = s.alfred ? 'Its workflows, web searches and snippets' : 'Alfred is not installed';
  $<HTMLInputElement>('#alfred').disabled = !s.alfred;
  const field = (id: string, v: string) => { const el = $<HTMLInputElement>(id); if (document.activeElement !== el) el.value = v; };
  field('#hotkeys', c.hotkeys.join(', '));
  field('#listenHotkey', c.listenHotkey);
  for (const k of ['voice', 'naturalVoices', 'listen'] as const) $<HTMLInputElement>(`#${k}`).disabled = s.demo;
  $('#demoNote').hidden = !s.demo;
  $<HTMLSelectElement>('#theme').value = c.theme;
  $('#startOver').textContent = `Start ${s.characters.find((k) => k.id === c.character)?.name ?? 'over'} over…`;
  const m = s.model, engine = $<HTMLSelectElement>('#modelEngine');
  engine.replaceChildren(
    new Option(`Default: ${m.engines[m.env ?? ''] ?? m.engines['claude-code']}${m.env ? ' (MODEL_ENGINE)' : ''}`, ''),
    ...Object.entries(m.engines).map(([k, t]) => new Option(t, k)), new Option('Nobody: chat is off', 'off'));
  engine.value = c.modelEngine ?? '';
  engine.disabled = s.demo || m.brain;
  $<HTMLInputElement>('#modelName').disabled = s.demo || m.brain || c.modelEngine === 'off';
  $<HTMLInputElement>('#modelName').placeholder = m.picked?.model ?? '';
  field('#modelName', c.modelName ?? '');
  $('#modelNote').textContent = m.brain ? 'Your "brain" program answers; remove it from the settings file to choose here'
    : s.demo ? 'This is a demo run, so no model is called'
    : m.picked ? `Optional. Everything else works without it. Now: ${m.engines[m.picked.engine]}, ${m.picked.model}` : 'Off. Everything else works without it';
  const web = $<HTMLSelectElement>('#fallbackSearch');
  web.replaceChildren(...Object.entries(c.searches).map(([k, e]) => new Option(e.name, k)));
  web.value = c.fallbackSearch;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#agentRun button')) b.classList.toggle('on', b.value === c.agentRun);
  $('#folder').textContent = s.claude.folder ?? 'nowhere: the installed app does not carry its scripts';
  for (const k of ['mcp', 'hooks'] as const) Object.assign($<HTMLInputElement>(`#${k}`), { checked: s.claude[k], disabled: !s.claude.folder });
  $('#broken').hidden = !s.error;
  $('#broken').textContent = s.error ? `The settings file has a mistake, so nothing here is saved until it is fixed: ${s.error}` : '';
}

const set = async (patch: Partial<Config>) => show(await window.deskpet.invoke('settings-set', patch));

$<HTMLSelectElement>('#character').onchange = (e) => void set({ character: (e.target as HTMLSelectElement).value as Config['character'] });
$<HTMLSelectElement>('#modelEngine').onchange = (e) => { const v = (e.target as HTMLSelectElement).value; void set({ modelEngine: (v || null) as Config['modelEngine'], modelName: null }); };
$<HTMLSelectElement>('#theme').onchange = (e) => void set({ theme: (e.target as HTMLSelectElement).value as Config['theme'] });
$('#startOver').onclick = () => void window.deskpet.invoke('start-over');
$<HTMLSelectElement>('#fallbackSearch').onchange = (e) => void set({ fallbackSearch: (e.target as HTMLSelectElement).value });
for (const k of SWITCHES) $<HTMLInputElement>(`#${k}`).onchange = (e) => void set({ [k]: (e.target as HTMLInputElement).checked });
for (const b of document.querySelectorAll<HTMLButtonElement>('#agentRun button')) b.onclick = () => void set({ agentRun: b.value as Config['agentRun'] });

// Keys are kept on leaving the field, so a half-typed one is never bound.
const keys = (id: string, read: (v: string) => Partial<Config>) => {
  const el = $<HTMLInputElement>(id);
  el.onchange = () => void set(read(el.value));
  el.onkeydown = (e) => { if (e.key === 'Enter') el.blur(); if (e.key === 'Escape') { el.blur(); show(now); } };
};
keys('#hotkeys', (v) => ({ hotkeys: v.split(',').map((k) => k.trim()).filter(Boolean) }));
keys('#modelName', (v) => ({ modelName: v.trim() || null }));
keys('#listenHotkey', (v) => (v.trim() ? { listenHotkey: v.trim() } : {}));

for (const what of ['mcp', 'hooks'] as const) {
  const el = $<HTMLInputElement>(`#${what}`);
  el.onchange = async () => {
    const row = el.closest('.row')!;
    row.classList.add('busy');
    const r: { snapshot: Snapshot; problem: string | null } = await window.deskpet.invoke('connect', what, el.checked);
    row.classList.remove('busy');
    $('#problem').hidden = !r.problem;
    $('#problem').textContent = r.problem ?? '';
    show(r.snapshot);
  };
}

$('#file').onclick = () => window.deskpet.send('settings-file');
window.deskpet.on('settings', show);
void window.deskpet.invoke('settings').then(show);
