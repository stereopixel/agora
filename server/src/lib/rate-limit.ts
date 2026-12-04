/** A fixed-window counter per key, in memory (one API process). */
export class RateLimiter {
  readonly #hits = new Map<string, { count: number; reset: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** True if this hit is allowed. */
  take(key: string, now = Date.now()): boolean {
    const h = this.#hits.get(key);
    if (!h || h.reset <= now) {
      if (this.#hits.size > 50_000) this.#sweep(now);
      this.#hits.set(key, { count: 1, reset: now + this.windowMs });
      return true;
    }
    h.count += 1;
    return h.count <= this.max;
  }

  #sweep(now: number) {
    for (const [k, h] of this.#hits) if (h.reset <= now) this.#hits.delete(k);
  }
}
