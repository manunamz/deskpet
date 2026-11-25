import type { CharacterId } from '../shared/characters.ts';
import { TAILS } from './tails.ts';

const sway = document.querySelector<SVGGElement>('#sway')!;
const dot = document.querySelector<HTMLElement>('#dot')!;
const { classList } = document.body;

let press: { x: number; y: number } | null = null, dragging = false, over = false;
function hover(hit: boolean): void {
  if (hit === over) return;
  over = hit;
  classList.toggle('near', hit);
  window.deskpet.send('tail-hit', hit);
}
document.addEventListener('mousemove', (e) => hover(dragging || !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#sway')));
document.addEventListener('mouseleave', () => { if (!dragging) hover(false); });

// A click brings the pet back; a drag moves the tail along the edge.
sway.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  press = { x: e.screenX, y: e.screenY };
  sway.setPointerCapture(e.pointerId);
});
sway.addEventListener('pointermove', (e) => {
  if (!press || dragging || Math.hypot(e.screenX - press.x, e.screenY - press.y) < 5) return;
  dragging = true;
  window.deskpet.send('tail-drag', true);
});
const release = (e: PointerEvent) => {
  if (!press) return;
  press = null;
  if (dragging) { dragging = false; window.deskpet.send('tail-drag', false); hover(false); } else if (e.type === 'pointerup') window.deskpet.send('tail-click');
};
sway.addEventListener('pointerup', release);
sway.addEventListener('pointercancel', release);
document.addEventListener('contextmenu', (e) => { e.preventDefault(); window.deskpet.send('tail-menu'); });

window.deskpet.on('side', (side: string) => classList.toggle('left', side === 'left'));
window.deskpet.on('enter', () => { classList.remove('enter'); void document.body.offsetWidth; classList.add('enter'); });
window.deskpet.on('character', (id: CharacterId) => { document.body.dataset.character = id; sway.innerHTML = TAILS[id]; });
window.deskpet.on('life', (l: { mood: string }) => classList.toggle('wilting', l.mood === 'wilting'));
window.deskpet.on('waiting', (yes: boolean) => { dot.hidden = !yes; classList.toggle('waiting', yes); });
