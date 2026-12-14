import { DateTime } from "luxon";
import type { Prisma } from "@prisma/client";
import { isWorkingDay, type Policy } from "@/lib/hr-policy";
import { db } from "@/server/db";

export const dateOnly = (date: string) => new Date(`${date}T00:00:00.000Z`);

export async function attendanceMetrics(from: string, until: string, policy: Policy, holidays: Set<string>, client: Prisma.TransactionClient = db) {
  const range = { gte: dateOnly(from), lt: dateOnly(until) };
  const [people, checkIns, leave] = await Promise.all([
    client.employee.findMany({
      where: { startDate: { lt: range.lt }, OR: [{ endDate: null }, { endDate: { gte: range.gte } }] },
      select: { id: true, startDate: true, endDate: true },
    }),
    client.attendance.findMany({
      where: { workDate: range, checkInAt: { not: null } },
      select: { employeeId: true, workDate: true, checkOutAt: true, late: true },
    }),
    client.leaveRequest.findMany({
      where: { state: "APPROVED", startDate: { lt: range.lt }, endDate: { gte: range.gte } },
      select: { employeeId: true, startDate: true, endDate: true },
    }),
  ]);
  const byDay = new Map(checkIns.map((check) => [`${check.employeeId}:${check.workDate.toISOString().slice(0, 10)}`, check]));
  const leaveByEmployee = Map.groupBy(leave, ({ employeeId }) => employeeId);
  let expected = 0;
  let present = 0;
  let complete = 0;
  let late = 0;
  const start = DateTime.fromISO(from, { zone: policy.timezone });
  const end = DateTime.fromISO(until, { zone: policy.timezone });
  for (let day = start; day < end; day = day.plus({ days: 1 })) {
    const iso = day.toISODate()!;
    if (!isWorkingDay(iso, policy, holidays)) continue;
    const date = dateOnly(iso);
    for (const person of people) {
      if (person.startDate > date || (person.endDate && person.endDate < date)) continue;
      if (leaveByEmployee.get(person.id)?.some(({ startDate, endDate }) => startDate <= date && date <= endDate)) continue;
      expected++;
      const check = byDay.get(`${person.id}:${iso}`);
      if (!check) continue;
      present++;
      if (check.checkOutAt) complete++;
      if (check.late) late++;
    }
  }
  return { expected, present, complete, late };
}
