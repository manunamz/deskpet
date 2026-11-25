// One look, given to every drawing: no outlines, light above and cool below, warm at the heart.
const NS = 'http://www.w3.org/2000/svg';
const ids = new Map<string, string>();

const stop = (at: number, color: string) => `<stop offset="${at}" style="stop-color:${color}"/>`;
const mix = (c: string, share: number, other: string) => `color-mix(in oklab, ${c} ${share}%, ${other})`;
const HEART = '<radialGradient id="heart" cx=".5" cy=".62" r=".52"><stop offset="0" stop-color="#fffdf2" stop-opacity=".85"/><stop offset=".4" stop-color="#fff3cf" stop-opacity=".6"/><stop offset=".72" stop-color="#ffeccb" stop-opacity=".24"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';

/** Colours stay live, so a wilting or raging pet's gradients change with it. */
function gradient(defs: Element, fill: string): string {
  let id = ids.get(fill);
  if (!id) {
    ids.set(fill, id = `tint${ids.size}`);
    defs.insertAdjacentHTML('beforeend', `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stop(0, mix(fill, 84, 'white'))}${stop(0.35, mix(fill, 66, 'white'))}${stop(0.75, mix(fill, 92, 'white'))}${stop(1, mix(fill, 74, '#4a6df0'))}</linearGradient>`);
  }
  return `url(#${id})`;
}

export function glow(within: Element, defs: Element): void {
  if (!defs.querySelector('#heart')) defs.insertAdjacentHTML('beforeend', HEART);
  for (const el of within.querySelectorAll<SVGGraphicsElement>('.line:not([fill=none], [fill^=url])')) {
    const fill = el.getAttribute('fill');
    if (!fill) continue;
    el.setAttribute('fill', gradient(defs, fill));
    // Only enough of an edge to tell a paw from the belly behind it.
    el.style.stroke = mix(fill, 68, '#3552c8');
    const box = el.getBBox();
    if (box.width < 50 || box.height < 30 || !el.closest('.core, .warm')) continue;
    const heart = el.cloneNode() as SVGElement;
    heart.removeAttribute('class');
    heart.removeAttribute('style');
    heart.setAttribute('fill', 'url(#heart)');
    el.after(heart);
  }
}

export function makeDefs(svg: Element): Element { return svg.insertBefore(document.createElementNS(NS, 'defs'), svg.firstChild); }
