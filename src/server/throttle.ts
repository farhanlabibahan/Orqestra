// Sign-in throttle (FR-M1-05): five failed sign-ins per email and per IP in 15 minutes
// lock further tries for a short time. A counter in memory is enough for one deployment
// (noted in docs/deploy.md). Pure logic with an injected clock, so it can be tested.
// Owner: Person A.

export const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES = 5;

export type Throttle = {
  /** True when this key has already used up its failures, so the attempt should be refused. */
  blocked(key: string): boolean;
  /** Record one failed attempt. */
  fail(key: string): void;
  /** Forget a key after a successful sign-in. */
  clear(key: string): void;
};

export function createThrottle(now: () => number = Date.now): Throttle {
  const failures = new Map<string, number[]>();
  const recent = (key: string) => {
    const t = now();
    const list = (failures.get(key) ?? []).filter((x) => t - x < WINDOW_MS);
    failures.set(key, list);
    return list;
  };
  return {
    blocked: (key) => recent(key).length >= MAX_FAILURES,
    fail: (key) => void recent(key).push(now()),
    clear: (key) => void failures.delete(key),
  };
}

/** The shared throttle for this server process. */
const g = globalThis as unknown as { __orqThrottle?: Throttle };
export const signInThrottle: Throttle = (g.__orqThrottle ??= createThrottle());

export const emailKey = (email: string) => `email:${email.trim().toLowerCase()}`;
export const ipKey = (ip: string) => `ip:${ip}`;
