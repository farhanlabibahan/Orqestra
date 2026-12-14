import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSlidingThrottle, debounce, throttle } from "./throttle";

describe("createSlidingThrottle", () => {
  it("enforces sliding window limits and expires old hits", () => {
    let clock = 1_000;
    const limiter = createSlidingThrottle({ limit: 3, windowMs: 1_000, now: () => clock });

    expect(limiter.hit("k1")).toEqual({ allowed: true, remaining: 2, retryAfterMs: 0 });
    clock += 200;
    expect(limiter.hit("k1")).toEqual({ allowed: true, remaining: 1, retryAfterMs: 0 });
    clock += 200;
    expect(limiter.hit("k1")).toEqual({ allowed: true, remaining: 0, retryAfterMs: 0 });

    const blocked = limiter.hit("k1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBe(600);

    clock += 600;
    expect(limiter.hit("k1").allowed).toBe(true);
  });

  it("bounds stored keys to maxKeys", () => {
    let clock = 0;
    const limiter = createSlidingThrottle({ limit: 1, windowMs: 10_000, maxKeys: 2, now: () => clock });

    expect(limiter.hit("a").allowed).toBe(true);
    expect(limiter.hit("b").allowed).toBe(true);
    expect(limiter.hit("c").allowed).toBe(true);
    // "a" was evicted as oldest when "c" arrived at capacity 2
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(false);
    expect(limiter.check("c").allowed).toBe(false);
    clock += 10_001;
    expect(limiter.check("b").allowed).toBe(true);
  });
});

describe("throttle and debounce", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("throttles bursts with leading and trailing execution", () => {
    const fn = vi.fn();
    let clock = 1000;
    const run = throttle(fn, 100, () => clock);

    run("a");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith("a");

    clock += 20;
    run("b");
    clock += 20;
    run("c");
    expect(fn).toHaveBeenCalledTimes(1);

    clock += 60;
    vi.advanceTimersByTime(80);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith("c");
  });

  it("debounces rapid calls and supports cancel", () => {
    const fn = vi.fn();
    const run = debounce(fn, 150);

    run(1);
    vi.advanceTimersByTime(100);
    run(2);
    vi.advanceTimersByTime(100);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(2);

    run(3);
    run.cancel();
    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
