import { readFile } from 'node:fs/promises';
import { run } from '../launcher/sources.ts';

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const unescape = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, e: string) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? whole);

/** Reads an XML property list. Dates and data come back as strings. */
export function parsePlist(xml: string): any {
  const tokens = xml.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)(plist|dict|array|key|string|integer|real|true|false|date|data)\b[^>]*?(\/?)>([^<]*)/g);
  const root: any[] = [];
  const stack: { into: any; key?: string }[] = [{ into: root }];
  const put = (v: any) => {
    const top = stack[stack.length - 1];
    if (Array.isArray(top.into)) top.into.push(v);
    else if (top.key !== undefined) { Object.defineProperty(top.into, top.key, { value: v, enumerable: true, writable: true, configurable: true }); top.key = undefined; }
  };
  for (const [, close, tag, empty, text] of tokens) {
    if (tag === 'plist') continue;
    if (tag === 'dict' || tag === 'array') {
      if (close) { if (stack.length > 1) stack.pop(); continue; }
      const v = tag === 'dict' ? {} : [];
      put(v);
      if (!empty) stack.push({ into: v });
    } else if (close) continue;
    else if (tag === 'key') stack[stack.length - 1].key = unescape(text);
    else if (tag === 'true' || tag === 'false') put(tag === 'true');
    else if (tag === 'integer' || tag === 'real') put(Number(text));
    else put(unescape(text));
  }
  return root[0];
}

export async function readPlist(path: string): Promise<any> {
  const raw = await readFile(path).catch(() => null);
  if (!raw) return null;
  const text = raw.subarray(0, 6).toString() === 'bplist' ? await run('plutil', ['-convert', 'xml1', '-o', '-', path]) : raw.toString('utf8');
  return parsePlist(text) ?? null;
}
