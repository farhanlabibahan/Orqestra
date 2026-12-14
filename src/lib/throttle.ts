// Pure, zero-dependency throttling and debouncing utilities for server and client use.

export type SlidingThrottleOptions = {
  limit: number;
  windowMs: number;
  /** Cap stored keys to prevent unbounded memory growth under churn. */
  maxKeys?: number;
  now?: () => number;
};

export type ThrottleVerdict = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

export type SlidingThrottle = {
  /** Inspect whether the key is currently within the limit without recording a hit. */
  check(key: string): ThrottleVerdict;
  /** Record a hit if allowed and return the verdict. Refused hits are not recorded. */
  hit(key: string): ThrottleVerdict;
  /** Unconditionally record an event (e.g. a failed sign-in attempt). */
  record(key: string): void;
  /** Clear stored timestamps for a key. */
  clear(key: string): void;
};

/** Pure sliding-window rate limiter with an injected clock and bounded key storage. */
export function createSlidingThrottle(opts: SlidingThrottleOptions): SlidingThrottle {
  const { limit, windowMs, maxKeys = 4096, now = Date.now } = opts;
  const buckets = new Map<string, number[]>();

  const pruneBucket = (key: string, t: number): number[] => {
    const existing = buckets.get(key);
    if (!existing) return [];
    const active = existing.filter((stamp) => t - stamp < windowMs);
    if (active.length === 0) {
      buckets.delete(key);
      return [];
    }
    if (active.length !== existing.length) buckets.set(key, active);
    return active;
  };

  const evictIfFull = (t: number) => {
    if (buckets.size < maxKeys) return;
    for (const key of buckets.keys()) {
      pruneBucket(key, t);
      if (buckets.size < maxKeys) return;
    }
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) buckets.delete(oldestKey);
  };

  const verdictFor = (active: number[], t: number): ThrottleVerdict => {
    if (active.length >= limit) {
      const oldest = active[0] ?? t;
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(0, oldest + windowMs - t),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, limit - active.length),
      retryAfterMs: 0,
    };
  };

  const append = (key: string, t: number, active: number[]) => {
    if (!buckets.has(key)) evictIfFull(t);
    // Refresh insertion order so active keys stay hot during eviction.
    buckets.delete(key);
    buckets.set(key, [...active, t]);
  };

  return {
    check(key) {
      const t = now();
      return verdictFor(pruneBucket(key, t), t);
    },
    hit(key) {
      const t = now();
      const active = pruneBucket(key, t);
      const verdict = verdictFor(active, t);
      if (!verdict.allowed) return verdict;
      append(key, t, active);
      return { allowed: true, remaining: Math.max(0, verdict.remaining - 1), retryAfterMs: 0 };
    },
    record(key) {
      const t = now();
      const active = pruneBucket(key, t);
      append(key, t, active);
    },
    clear(key) {
      buckets.delete(key);
    },
  };
}

export type ThrottledFn<A extends unknown[]> = ((...args: A) => void) & {
  cancel: () => void;
  flush: () => void;
};

/** Pure leading+trailing function throttle for UI handlers and rapid events. */
export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
  now: () => number = Date.now,
): ThrottledFn<A> {
  let lastRun = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingArgs: A | undefined;

  const invoke = (args: A) => {
    lastRun = now();
    pendingArgs = undefined;
    fn(...args);
  };

  const wrapped = ((...args: A) => {
    const elapsed = now() - lastRun;
    if (elapsed >= waitMs) {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      invoke(args);
      return;
    }
    pendingArgs = args;
    if (!timer) {
      timer = setTimeout(() => {
        timer = undefined;
        if (pendingArgs) invoke(pendingArgs);
      }, Math.max(0, waitMs - elapsed));
    }
  }) as ThrottledFn<A>;

  wrapped.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  wrapped.flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (pendingArgs) invoke(pendingArgs);
  };

  return wrapped;
}

/** Pure trailing debounce with cancel and flush controls. */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, waitMs: number): ThrottledFn<A> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingArgs: A | undefined;

  const wrapped = ((...args: A) => {
    pendingArgs = args;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      if (pendingArgs) {
        const argsToRun = pendingArgs;
        pendingArgs = undefined;
        fn(...argsToRun);
      }
    }, waitMs);
  }) as ThrottledFn<A>;

  wrapped.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  wrapped.flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (pendingArgs) {
      const argsToRun = pendingArgs;
      pendingArgs = undefined;
      fn(...argsToRun);
    }
  };

  return wrapped;
}
