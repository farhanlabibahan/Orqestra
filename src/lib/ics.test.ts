import { describe, expect, it } from "vitest";
import { buildIcs, escapeText, fold } from "@/lib/ics";

const now = new Date("2026-12-08T10:00:00Z");

describe("iCalendar feed (FR-M22-02)", () => {
  it("wraps events in a valid calendar with CRLF line ends", () => {
    const s = buildIcs([], { name: "Leave", now });
    expect(s.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(s.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(s.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("writes leave as an all-day event with an exclusive end date", () => {
    const s = buildIcs([{ kind: "allday", uid: "l1", summary: "Rafiq Hasan: away", startDate: "2026-12-30", endDate: "2027-01-02" }], { name: "Leave", now });
    expect(s).toContain("DTSTART;VALUE=DATE:20261230");
    expect(s).toContain("DTEND;VALUE=DATE:20270103");
    expect(s).toContain("UID:l1@orqestra");
    expect(s).toContain("DTSTAMP:20261208T100000Z");
    expect(s).toContain("TRANSP:TRANSPARENT");
  });

  it("writes an interview as a timed UTC event with its length", () => {
    const s = buildIcs([{ kind: "timed", uid: "i1", summary: "Interview", start: new Date("2026-12-10T05:30:00Z"), minutes: 45 }], { name: "Cal", now });
    expect(s).toContain("DTSTART:20261210T053000Z");
    expect(s).toContain("DTEND:20261210T061500Z");
  });

  it("escapes commas, semicolons, backslashes and newlines", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("folds lines longer than 75 octets and never splits a Bangla letter", () => {
    const long = "SUMMARY:" + "অনুপস্থিত ".repeat(12);
    const folded = fold(long);
    for (const line of folded.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(folded.split("\r\n").slice(1).every((l) => l.startsWith(" "))).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });

  it("keeps each event inside its own BEGIN and END", () => {
    const s = buildIcs(
      [
        { kind: "allday", uid: "a", summary: "A", startDate: "2026-12-13", endDate: "2026-12-13" },
        { kind: "allday", uid: "b", summary: "B", startDate: "2026-12-14", endDate: "2026-12-14" },
      ],
      { name: "x", now },
    );
    expect(s.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(s.match(/END:VEVENT/g)).toHaveLength(2);
  });
});
