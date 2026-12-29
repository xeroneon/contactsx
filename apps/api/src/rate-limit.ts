/**
 * Small in-memory sliding-window rate limiter for the auth endpoints.
 * Per-process is fine for ContactsX (single API process); state resets on
 * restart, which only makes the limits slightly more permissive.
 */
export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number }

export class RateLimiter {
  private readonly hits = new Map<string, number[]>()

  constructor(
    private readonly windowMs: number,
    private readonly max: number,
    private readonly now: () => number,
  ) {}

  check(key: string): RateLimitDecision {
    const nowMs = this.now()
    const cutoff = nowMs - this.windowMs
    const recent = (this.hits.get(key) ?? []).filter((t) => t > cutoff)
    if (recent.length >= this.max) {
      const oldest = recent[0] ?? nowMs
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000))
      this.hits.set(key, recent)
      return { allowed: false, retryAfterSeconds }
    }
    recent.push(nowMs)
    this.hits.set(key, recent)
    if (this.hits.size > 5000) this.prune(cutoff)
    return { allowed: true }
  }

  reset(): void {
    this.hits.clear()
  }

  private prune(cutoff: number): void {
    for (const [key, times] of this.hits) {
      const kept = times.filter((t) => t > cutoff)
      if (kept.length === 0) this.hits.delete(key)
      else this.hits.set(key, kept)
    }
  }
}
