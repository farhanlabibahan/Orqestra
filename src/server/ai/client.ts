// AI runtime (Plan 8.11). Owner: Person B.
// PHASE 0 STUB: signatures and the error type only. No model is called.
// Phase 1 (B) adds providers, schemas, timeout, retry, breaker, daily cap and logging.

export type TaskName = "draft-criteria" | "compile-agent" | "evaluate";

/** Thrown when a model task fails. Pages catch it and offer the manual path. */
export class AiUnavailable extends Error {
  constructor() {
    super("AI is unavailable; use the manual path");
    this.name = "AiUnavailable";
  }
}

export async function runTask<T = unknown>(_task: TaskName, _input: unknown): Promise<T> {
  throw new AiUnavailable();
}
