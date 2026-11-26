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
