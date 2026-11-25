// One bubble at a time. Says expire by themselves; asks wait for an answer.

export interface Bubble {
  id: string;
  text: string;
  kind: 'say' | 'ask';
  choices: string[];
  input: boolean;
  from?: string;
}

interface Item extends Bubble {
  open: boolean;
  timeout: number;
  onShow?: () => void;
  resolve?: (answer: string | null) => void;
}

const MAX_QUEUE = 20;
const MAX_TEXT = 4000;
const STALLED = 60_000;

export class Speech {
  private queue: Item[] = [];
  private current: Item | null = null;
  private timer: NodeJS.Timeout | undefined;
  private n = 0;
  private paused = false;
  private show: (b: Bubble | null) => void;
  private pace: number;
  /** While this says so, a bubble stays up past its time. */
  hold: () => boolean = () => false;
  /** Told when what is waiting changes while paused. */
  changed: () => void = () => {};

  constructor(show: (b: Bubble | null) => void, pace = 1) {
    this.show = show;
    this.pace = pace;
  }

  /** How many are waiting to be seen. */
  get waiting(): number { return this.queue.length; }

  /** While paused nothing is shown: what is said waits, and questions still run out of time. */
  pause(on: boolean): void {
    if (on === this.paused) return;
    this.paused = on;
    const c = this.current;
    if (!on) return c ? undefined : this.advance();
    clearTimeout(this.timer);
    if (!c) return;
    this.current = null;
    this.show(null);
    if (c.kind === 'ask' || c.open) { this.queue.unshift(c); this.expireUnseen(c); }
  }

  private expireUnseen(c: Item): void {
    if (c.kind === 'ask') setTimeout(() => { if (this.queue.includes(c)) this.answer(c.id, null); }, c.timeout * this.pace);
  }

  get showing(): Bubble | null { return this.current; }

  say(text: string, o: { id?: string; append?: boolean; done?: boolean; from?: string; onShow?: () => void } = {}): string {
    const streaming = o.done === false;
    const old = o.id ? [this.current, ...this.queue].find((i) => i && i.id === o.id && i.kind === 'say') : undefined;
    if (old) {
      old.text = (o.append ? old.text + text : text).slice(0, MAX_TEXT);
      old.open = streaming;
      if (old === this.current) { this.show(bubble(old)); this.arm(); }
      return old.id;
    }
    const id = o.id ?? `s${++this.n}`;
    this.push({ id, text: text.slice(0, MAX_TEXT), kind: 'say', choices: [], input: false, from: o.from, open: streaming, timeout: 0, onShow: o.onShow });
    return id;
  }

  ask(text: string, o: { choices?: string[]; input?: boolean; timeoutMs?: number; from?: string; signal?: AbortSignal } = {}): Promise<string | null> {
    return new Promise((resolve) => {
      const id = `q${++this.n}`;
      const pushed = this.push({ id, text: text.slice(0, MAX_TEXT), kind: 'ask', choices: o.choices ?? [], input: o.input ?? false, from: o.from, open: true, timeout: o.timeoutMs ?? 120_000, resolve });
      if (!pushed) return resolve(null);
      o.signal?.addEventListener('abort', () => this.answer(id, null));
    });
  }

  answer(id: string, answer: string | null): boolean {
    const at = this.queue.findIndex((i) => i.id === id);
    if (at >= 0) { this.queue.splice(at, 1)[0].resolve?.(answer); this.changed(); return true; }
    const c = this.current;
    if (c?.id !== id) return false;
    this.current = null;
    c.resolve?.(answer);
    this.advance();
    return true;
  }

  dismiss(): void { if (this.current) this.answer(this.current.id, null); }

  private push(item: Item): boolean {
    if (this.queue.length >= MAX_QUEUE) return false;
    this.queue.push(item);
    if (this.paused) { this.expireUnseen(item); this.changed(); } else if (!this.current) this.advance();
    return true;
  }

  private advance(): void {
    clearTimeout(this.timer);
    this.current = this.queue.shift() ?? null;
    this.show(this.current && bubble(this.current));
    this.current?.onShow?.();
    this.arm();
  }

  private arm(): void {
    clearTimeout(this.timer);
    const c = this.current;
    if (!c) return;
    const ms = c.kind === 'ask' ? c.timeout : c.open ? STALLED : Math.min(30_000, 2200 + c.text.length * 70);
    const expire = () => {
      if (c.kind === 'say' && this.hold()) this.timer = setTimeout(expire, 400);
      else this.answer(c.id, null);
    };
    this.timer = setTimeout(expire, ms * this.pace);
  }
}

const bubble = ({ id, text, kind, choices, input, from }: Item): Bubble => ({ id, text, kind, choices, input, from });
