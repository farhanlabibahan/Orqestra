import { DateTime } from "luxon";

/** Dates are shown in Asia/Dhaka. */
export function formatDhaka(d: Date | string, withTime = false): string {
  const dt = DateTime.fromJSDate(new Date(d), { zone: "Asia/Dhaka" });
  return dt.toFormat(withTime ? "d LLL yyyy, h:mm a" : "d LLL yyyy");
}
