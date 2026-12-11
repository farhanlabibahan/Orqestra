// AI call log and daily budget storage (Plan 8.11, AI-22). Owner: Person B.
// The store is an interface so runTask is testable without a database; the default talks to db.
import { createHash } from "node:crypto";

export type AiLogRow = {
  task: string;
  model: string;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  schemaOk: boolean;
  /** sha256 of JSON.stringify(input). The input text itself is never stored. */
  inputHash: string;
  error?: string | null;
};

export interface AiStore {
  /** Daily cap and the zone that decides where "today" starts. */
  policy(): Promise<{ cap: number; timezone: string }>;
  countSince(since: Date): Promise<number>;
  record(row: AiLogRow): Promise<void>;
}

export const DEFAULT_DAILY_CAP = 200;
export const DEFAULT_TIMEZONE = "Asia/Dhaka";

export const hashInput = (input: unknown) =>
  createHash("sha256").update(JSON.stringify(input) ?? "").digest("hex");

// Imported lazily so loading this module never opens a database connection.
const getDb = async () => (await import("@/server/db")).db;

export const dbStore: AiStore = {
  async policy() {
    const p = await (await getDb()).orgPolicy.findFirst({ select: { aiDailyCallCap: true, timezone: true } });
    return { cap: p?.aiDailyCallCap ?? DEFAULT_DAILY_CAP, timezone: p?.timezone ?? DEFAULT_TIMEZONE };
  },
  async countSince(since) {
    return (await getDb()).aiCallLog.count({ where: { createdAt: { gte: since } } });
  },
  async record(row) {
    await (await getDb()).aiCallLog.create({
      data: { ...row, error: row.error ?? null },
    });
  },
};

function offsetMs(ms: number, timeZone: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(ms)
      .map((x) => [x.type, Number(x.value)]),
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** Start of the local calendar day containing `ms` in `timeZone` (UTC if the zone is unknown). */
export function startOfLocalDay(ms: number, timeZone: string): Date {
  try {
    const offset = offsetMs(ms, timeZone); // wall clock minus UTC; zones with a DST jump mid-day may be off by an hour
    const wall = ms + offset;
    return new Date(Math.floor(wall / 86400000) * 86400000 - offset);
  } catch {
    return new Date(Math.floor(ms / 86400000) * 86400000);
  }
}
