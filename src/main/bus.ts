export interface BusEvent { id: number; type: string; at: string; data: unknown }

const KEEP = 500;

export class Bus {
  private log: BusEvent[] = [];
  private subs = new Set<(e: BusEvent) => void>();
  // Ids continue across restarts, so a client resuming from an old id misses nothing.
  private next = Date.now() * 1000;

  get last(): number { return this.next - 1; }

  emit(type: string, data: unknown = {}): BusEvent {
    const e = { id: this.next++, type, at: new Date().toISOString(), data };
    this.log.push(e);
    if (this.log.length > KEEP) this.log.shift();
    for (const s of [...this.subs]) s(e);
    return e;
  }

  subscribe(fn: (e: BusEvent) => void): () => void {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

  after(id: number, types?: string[]): BusEvent[] {
    return this.log.filter((e) => e.id > id && (!types || types.includes(e.type)));
  }

  wait(after: number, ms: number, types: string[] | undefined, signal: AbortSignal): Promise<BusEvent[]> {
    const ready = this.after(after, types);
    if (ready.length || ms <= 0 || signal.aborted) return Promise.resolve(ready);
    return new Promise((res) => {
      const finish = () => { off(); clearTimeout(timer); signal.removeEventListener('abort', finish); res(this.after(after, types)); };
      const off = this.subscribe((e) => { if (!types || types.includes(e.type)) finish(); });
      const timer = setTimeout(finish, ms);
      signal.addEventListener('abort', finish);
    });
  }
}
