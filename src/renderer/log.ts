import type { Activity, Entry } from '../main/sessions.ts';

interface Tab { id: string; name: string; activity: Activity }

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const tabsEl = $<HTMLElement>('#tabs'), list = $<HTMLElement>('#list'), empty = $<HTMLElement>('#empty'), follow = $<HTMLElement>('#follow');
const MAX = 400;
let tabs: Tab[] = [], current = '', following = true;

function row(e: Entry): HTMLLIElement {
  const li = document.createElement('li');
  li.className = e.kind;
  li.textContent = e.text;
  li.title = new Date(e.at).toLocaleTimeString();
  if (e.text.length > 420 || e.text.split('\n').length > 6) {
    li.classList.add('long');
    li.onclick = () => { if (!getSelection()?.toString()) li.classList.toggle('open'); };
  }
  return li;
}

function settle(): void {
  empty.hidden = list.childElementCount > 0;
  follow.hidden = following;
  if (following) list.scrollTop = list.scrollHeight;
}

async function show(id: string): Promise<void> {
  current = id;
  following = true;
  const entries: Entry[] = await window.deskpet.invoke('log-entries', id);
  if (current !== id) return;
  list.replaceChildren(...entries.map(row));
  paintTabs();
  settle();
}

function paintTabs(): void {
  tabsEl.replaceChildren(...tabs.map((t) => {
    const b = document.createElement('button');
    b.textContent = t.name;
    b.className = `${t.activity}${t.id === current ? ' on' : ''}`;
    b.title = t.activity === 'needs' ? 'Needs you' : t.activity;
    b.onclick = () => void show(t.id);
    return b;
  }));
}

list.addEventListener('scroll', () => {
  following = list.scrollHeight - list.scrollTop - list.clientHeight < 30;
  follow.hidden = following;
});
follow.onclick = () => { following = true; settle(); };
$<HTMLElement>('#close').onclick = () => window.deskpet.send('log-close');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.deskpet.send('log-close'); });

window.deskpet.on('log-tabs', (t: Tab[]) => {
  tabs = t;
  if (!tabs.some((x) => x.id === current)) {
    if (tabs.length) void show(tabs[0].id);
    else { current = ''; list.replaceChildren(); settle(); }
  }
  paintTabs();
});
window.deskpet.on('log-entry', (id: string, e: Entry) => {
  if (id !== current) return;
  list.append(row(e));
  while (list.childElementCount > MAX) list.firstElementChild!.remove();
  settle();
});
window.deskpet.on('log-open', (id: string) => {
  document.body.classList.remove('unfurl');
  void document.body.offsetWidth; // restart the animation
  document.body.classList.add('unfurl');
  void show(id);
});
settle();
