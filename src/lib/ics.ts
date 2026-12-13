// iCalendar (RFC 5545) builder for the leave and interview feed (FR-M22-02). Pure code. Owner: Person A.
// Leave is written as all-day events (the end date is exclusive in iCalendar). Interviews are timed UTC events.
// Reasons and leave types are never written: a calendar app is shared with other tools and people.

export type IcsEvent =
  | { kind: "allday"; uid: string; summary: string; startDate: string; endDate: string } // inclusive ISO dates
  | { kind: "timed"; uid: string; summary: string; start: Date; minutes: number; description?: string };

const CRLF = "\r\n";

/** Escapes TEXT values: backslash, semicolon, comma and newlines. */
export const escapeText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a line at 75 octets, continuing with a single space, without splitting a multi-byte character. */
export function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (bytes + n > limit) {
      out.push(cur);
      cur = " ";
      bytes = 1;
      limit = 75;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join(CRLF);
}

const compactDate = (iso: string) => iso.replace(/-/g, "");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const nextDay = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

export function buildIcs(events: IcsEvent[], opts: { name: string; now?: Date; host?: string }): string {
  const now = opts.now ?? new Date();
  const host = opts.host ?? "orqestra";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Orqestra//Leave and interviews//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${escapeText(opts.name)}`];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@${host}`, `DTSTAMP:${stamp(now)}`);
    if (e.kind === "allday") {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(e.startDate)}`, `DTEND;VALUE=DATE:${compactDate(nextDay(e.endDate))}`, "TRANSP:TRANSPARENT");
    } else {
      lines.push(`DTSTART:${stamp(e.start)}`, `DTEND:${stamp(new Date(e.start.getTime() + e.minutes * 60_000))}`);
      if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    }
    lines.push(`SUMMARY:${escapeText(e.summary)}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join(CRLF) + CRLF;
}
