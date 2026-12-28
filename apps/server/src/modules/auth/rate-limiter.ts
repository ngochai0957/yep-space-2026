export class LoginRateLimiter {
  private readonly attempts = new Map<string, number[]>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(options: { maxAttempts: number; windowMs: number }) {
    this.maxAttempts = options.maxAttempts;
    this.windowMs = options.windowMs;
  }

  isRateLimited(key: string): boolean {
    const recent = this.getRecentAttempts(key);
    return recent.length >= this.maxAttempts;
  }

  recordFailure(key: string): void {
    const recent = this.getRecentAttempts(key);
    recent.push(Date.now());
    this.attempts.set(key, recent);
  }

  reset(key: string): void {
    this.attempts.delete(key);
  }

  private getRecentAttempts(key: string): number[] {
    const cutoff = Date.now() - this.windowMs;
    const recent = (this.attempts.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      this.attempts.delete(key);
    } else {
      this.attempts.set(key, recent);
    }
    return recent;
  }
}
