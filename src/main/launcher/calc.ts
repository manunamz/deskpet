// A small recursive-descent calculator, so typed text never reaches eval.

const FUNCS: Record<string, (n: number) => number> = {
  sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs,
  round: Math.round, floor: Math.floor, ceil: Math.ceil, ln: Math.log, log: Math.log10,
};

export function calculate(src: string): number | null {
  const s = src.replace(/^=/, '').replace(/,/g, '').trim();
  if (!/\d|pi/.test(s) || !/[+\-*/^%(]/.test(s)) return null;
  let i = 0;
  let depth = 0;
  const ws = () => { while (s[i] === ' ') i++; };
  const eat = (c: string) => { ws(); if (s[i] === c) { i++; return true; } return false; };
  const sum = (): number => {
    let v = product();
    for (;;) {
      if (eat('+')) v += product();
      else if (eat('-')) v -= product();
      else return v;
    }
  };
  const product = (): number => {
    let v = unary();
    for (;;) {
      if (eat('*')) v *= unary();
      else if (eat('/')) v /= unary();
      else if (eat('%')) v %= unary();
      else return v;
    }
  };
  const unary = (): number => {
    if (++depth > 200) throw new Error('too deep');
    try { return eat('-') ? -unary() : eat('+') ? unary() : power(); } finally { depth--; }
  };
  const power = (): number => {
    const base = atom();
    return eat('^') ? base ** unary() : base;
  };
  const atom = (): number => {
    if (eat('(')) {
      const v = sum();
      if (!eat(')')) throw new Error('unclosed');
      return v;
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) { i += num[0].length; return Number(num[0]); }
    const word = /^[a-z]+/.exec(s.slice(i));
    if (word) {
      i += word[0].length;
      if (word[0] === 'pi') return Math.PI;
      if (word[0] === 'e') return Math.E;
      if (Object.hasOwn(FUNCS, word[0]) && eat('(')) {
        const v = sum();
        if (!eat(')')) throw new Error('unclosed');
        return FUNCS[word[0]](v);
      }
    }
    throw new Error('unexpected');
  };
  try {
    const v = sum();
    ws();
    return i === s.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null;
  } catch { return null; }
}
