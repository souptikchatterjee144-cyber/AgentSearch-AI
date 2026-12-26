import { fail } from "./contract.ts";

// Admit complete requests, not idle sockets. A released slot goes directly
// to the oldest caller so new arrivals cannot overtake queued requests.
export class Capacity {
  limit: number;
  maxWaiting: number;
  active = 0;
  waiting = new Set<() => void>();
  constructor(limit = 8, maxWaiting = 40) {
    this.limit = limit;
    this.maxWaiting = maxWaiting;
  }
  async acquire(signal: AbortSignal) {
    signal.throwIfAborted();
    if (this.active < this.limit) {
      this.active++;
      return;
    }
    if (this.waiting.size >= this.maxWaiting)
      fail("internal", "Retrieval queue full. Retry later.");
    await new Promise<void>((resolve, reject) => {
      const admit = () => {
        signal.removeEventListener("abort", cancel);
        resolve();
      };
      const cancel = () => {
        this.waiting.delete(admit);
        reject(signal.reason);
      };
      this.waiting.add(admit);
      signal.addEventListener("abort", cancel, { once: true });
    });
  }
  release() {
    const next = this.waiting.values().next().value;
    if (next) {
      this.waiting.delete(next);
      next();
    } else this.active--;
  }
}
