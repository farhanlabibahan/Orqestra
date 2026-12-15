// Makes sure the demo company exists and is current. Owner: Person A.
// The demo database is created once by `npm run demo:setup`; this reseeds it when it is
// empty or its newest attendance is more than three days old, so the dashboard shows "today".
import type { PrismaClient } from "@prisma/client";
import { latestAttendanceDate, seedDemo, todayInDhaka } from "@/server/demo/seed";

export async function ensureDemoData(db: PrismaClient): Promise<void> {
  if ((await db.organisation.count()) === 0) return seedDemo(db);
  const latest = await latestAttendanceDate(db);
  const ageDays = latest ? (Date.parse(todayInDhaka()) - Date.parse(latest)) / 86400000 : Infinity;
  if (ageDays > 3) await seedDemo(db);
}
