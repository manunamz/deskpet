// The menu bar icon: the pet as it looks now, shrunk. macOS wants a silhouette, which it tints itself.
import type { Art } from './art.ts';

const SIZE = 44;

export async function icon(root: SVGGElement, art: Art, silhouette: boolean, dot: boolean): Promise<string> {
  const copy = root.cloneNode(true) as SVGGElement;
  copy.removeAttribute('transform');
  for (const el of copy.querySelectorAll('[opacity=".075"], .ember, [id^=brow], [id^=lid], [id^=blush], #mouth')) el.remove();
  if (silhouette) for (const el of copy.querySelectorAll('#eyeL, #eyeR')) el.remove();
  const css = getComputedStyle(document.body);
  let body = new XMLSerializer().serializeToString(copy);
  body = body.replace(/var\((--[\w-]+)\)/g, (_m, name: string) => css.getPropertyValue(name).trim() || '#000');
  const box = root.getBBox();
  const side = Math.max(box.width, box.height) + 6;
  const x = box.x + box.width / 2 - side / 2, y = box.y + box.height / 2 - side / 2;
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="${x} ${y} ${side} ${side}"><style>.line{stroke:#22333b;stroke-width:2.4;stroke-linejoin:round}</style>${body}</svg>`)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  c.drawImage(img, 0, 0);
  const round = (cx: number, cy: number, r: number) => { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); };
  if (silhouette) {
    c.globalCompositeOperation = 'source-in';
    c.fillRect(0, 0, SIZE, SIZE);
    c.globalCompositeOperation = 'destination-out';
    for (const [ex, ey] of art.eyes) round(((ex - x) / side) * SIZE, ((ey - y) / side) * SIZE, 2.6);
  }
  if (dot) {
    c.globalCompositeOperation = 'destination-out';
    round(SIZE - 8, 8, 10);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = silhouette ? '#000' : '#ef6f5c';
    round(SIZE - 8, 8, 7);
  }
  return canvas.toDataURL();
}
