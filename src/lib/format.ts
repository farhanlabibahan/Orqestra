// Display helpers for dates and times in the organisation's time zone. Owner: Person A.
export const fmtTime = (iso: string | null, tz = "Asia/Dhaka") =>
  iso ? new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)) : "–";

export const fmtDate = (iso: string, tz = "Asia/Dhaka") =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));

export const fmtDateTime = (iso: string, tz = "Asia/Dhaka") =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
