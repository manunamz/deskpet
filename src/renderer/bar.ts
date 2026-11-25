import type { Result } from '../main/launcher/launcher.ts';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const input = $<HTMLInputElement>('#q'), list = $<HTMLElement>('#list'), panel = $<HTMLElement>('#panel'), modeEl = $<HTMLElement>('#mode'), promptEl = $<HTMLElement>('#prompt');
const mac = navigator.platform.startsWith('Mac');

type Mode = 'search' | 'chat' | 'reply';
let mode: Mode = 'search', above = true, results: Result[] = [], at = 0, asked = 0;
let shownFor = '';
const icons = new Map<string, string | null>();
const LOOK: Record<Mode, [string, string]> = { search: ['', 'Open, find, calculate, ask…'], chat: ['💬', ''], reply: ['💬', 'Your answer'] };

function setMode(m: Mode): void {
  mode = m;
  modeEl.textContent = LOOK[m][0];
  input.placeholder = LOOK[m][1];
  void search();
}

async function search(): Promise<void> {
  const turn = ++asked;
  const query = input.value;
  const found: Result[] = mode === 'search' ? await window.deskpet.invoke('search', query) : [];
  if (turn !== asked) return; // a newer keystroke is already being answered
  results = found;
  shownFor = query;
  at = 0;
  render();
}

function render(): void {
  list.replaceChildren(...results.map((r, i) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    const icon = document.createElement('span'), words = document.createElement('span'), title = document.createElement('div'), sub = document.createElement('div'), key = document.createElement('kbd');
    icon.className = 'icon'; words.className = 'words'; title.className = 'title'; sub.className = 'sub';
    title.textContent = r.title;
    sub.textContent = r.subtitle;
    key.textContent = i === 0 ? '↩' : `${mac ? '⌘' : 'Alt+'}${i + 1}`;
    words.append(title, sub);
    icon.textContent = r.glyph;
    if (r.iconOf) void paintIcon(icon, r.iconOf);
    li.append(icon, words, key);
    li.onmousemove = () => { if (at !== i) { at = i; mark(); } };
    li.onclick = (e) => pick(i, e.metaKey || e.ctrlKey);
    return li;
  }));
  mark();
}

async function paintIcon(el: HTMLElement, path: string): Promise<void> {
  if (!icons.has(path)) {
    if (icons.size > 500) icons.clear();
    icons.set(path, await window.deskpet.invoke('icon', path));
  }
  const src = icons.get(path);
  if (!src) return;
  const img = new Image();
  img.src = src;
  el.replaceChildren(img);
}

function mark(): void {
  [...list.children].forEach((li, i) => { li.classList.toggle('on', i === at); li.setAttribute('aria-selected', String(i === at)); });
}

function pick(i: number, alt: boolean): void {
  const r = results[i];
  if (!r) return;
  if (r.action.type === 'fill' && !alt) { input.value = r.action.query; void search(); return; }
  if (r.action.type === 'chat' && !r.action.text) { input.value = ''; setMode('chat'); return; }
  window.deskpet.send('run', r.id, alt);
}

async function enter(alt: boolean): Promise<void> {
  if (mode !== 'search') {
    if (input.value.trim()) window.deskpet.send('submit', input.value.trim());
    return;
  }
  // Fast typists press Enter before results land; never run a stale one.
  if (shownFor !== input.value) await search();
  pick(at, alt);
}

input.addEventListener('input', () => void search());
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const n = results.length;
  const digit = (mac ? e.metaKey : e.altKey) && /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
  if (e.key === 'Escape') window.deskpet.send('close');
  else if (e.key === 'Enter') void enter(e.metaKey || e.ctrlKey);
  else if (digit) pick(digit - 1, false);
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
    // Results stack upward when the bar sits above the pet, so Up means the next one.
    const next = (e.key === 'ArrowDown') !== above ? 1 : -1;
    at = (at + next + n) % n;
    mark();
  } else if (e.key === 'Tab') { if (mode !== 'reply') setMode(mode === 'search' ? 'chat' : 'search'); }
  else return;
  e.preventDefault();
});
document.addEventListener('mousedown', (e) => { if (!panel.contains(e.target as Node)) window.deskpet.send('close'); else if (e.target !== input) e.preventDefault(); });

window.deskpet.on('open', (o: { mode: Mode; prompt: string; name: string; glyph: string; above: boolean; tail: number | null }) => {
  LOOK.search[0] = o.glyph;
  LOOK.chat[1] = `Say something to ${o.name}`;
  above = o.above;
  document.body.classList.toggle('above', above);
  panel.style.setProperty('--tail', o.tail === null ? '-999px' : `${Math.max(30, Math.min(570, o.tail))}px`);
  promptEl.textContent = o.prompt;
  promptEl.hidden = !o.prompt;
  input.value = '';
  setMode(o.mode);
  input.focus();
});
