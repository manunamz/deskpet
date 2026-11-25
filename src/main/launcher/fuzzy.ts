/** Score a query against a title: 0 is no match. Prefix beats word starts, beats initials, beats scattered letters. */
export function score(query: string, title: string): number {
  const q = query.toLowerCase(), t = title.toLowerCase();
  if (!q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 90 - Math.min(10, (t.length - q.length) * 0.2);
  const words = title.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[\s\-_.]+/).filter(Boolean);
  if (words.some((w) => w.startsWith(q))) return 75;
  if (words.map((w) => w[0]).join('').startsWith(q) && q.length > 1) return 70;
  if (q.length > 1 && t.includes(q)) return 55;
  if (q.length < 3) return 0;
  let at = -1, gaps = 0;
  for (const c of q) {
    const next = t.indexOf(c, at + 1);
    if (next < 0) return 0;
    if (at >= 0) gaps += next - at - 1;
    at = next;
  }
  return Math.max(0, 40 - gaps * 3);
}
