import { vi } from 'vitest';

function createClient(url, opts) {
  const handlers = {};
  return {
    url,
    opts,
    on(ev, fn) {
      (handlers[ev] = handlers[ev] || []).push(fn);
      return this;
    },
    emit(ev, ...args) {
      (handlers[ev] || []).slice().forEach((fn) => fn(...args));
    },
    subscribe: vi.fn(),
    end: vi.fn(),
  };
}

export const mqttMock = {
  connect: vi.fn(),
  clients: [],
  reset() {
    this.clients.length = 0;
    this.connect.mockReset();
    this.connect.mockImplementation((url, opts) => {
      const client = createClient(url, opts);
      this.clients.push(client);
      return client;
    });
  },
};
