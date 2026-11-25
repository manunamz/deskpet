interface Window {
  deskpet: {
    send(channel: string, ...a: unknown[]): void;
    invoke(channel: string, ...a: unknown[]): Promise<any>;
    on(channel: string, fn: (...a: any[]) => void): void;
  };
}
