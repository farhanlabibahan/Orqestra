import { connection } from "next/server";
import { CancelButton } from "@/components/leave/CancelButton";
import { LeaveChip } from "@/components/leave/LeaveChip";
import { FeedLink } from "@/components/leave/FeedLink";
import { RequestForm } from "@/components/leave/RequestForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { fmtDate } from "@/lib/format";
import { db } from "@/server/db";
import { auth } from "@/server/auth";
import { leaveBalances, listLeaveTypes, listMyLeave } from "@/server/hr/leave";
import { hasFeedLink } from "@/server/ics-feed";

export const instant = false;

const span = (a: string, b: string) => (a === b ? fmtDate(a) : `${fmtDate(a)} to ${fmtDate(b)}`);

export default async function LeavePage() {
  await connection();
  const session = await auth();
  const hasRecord = Boolean(await db.employee.findUnique({ where: { userId: session!.user.id }, select: { id: true } }));
  if (!hasRecord) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Leave" />
        <Card><p className="text-ink">Your account is not linked to an employee record yet, so there is no leave to show.</p></Card>
      </div>
    );
  }
  const [balances, mine, types, hasFeed] = await Promise.all([leaveBalances(), listMyLeave(), listLeaveTypes(), hasFeedLink()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Leave" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {balances.map((b) => (
          <Card key={b.typeId} className="!p-5">
            <p className="text-[13px] text-muted">{b.name}</p>
            {b.limited ? (
              <>
                <p className="mt-1 text-[28px] font-semibold tabular-nums text-ink">{b.remaining}<span className="text-[15px] font-normal text-muted"> of {b.allowance} days left</span></p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-chip" role="presentation"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (b.used / Math.max(1, b.allowance)) * 100)}%` }} /></div>
              </>
            ) : (
              <p className="mt-1 text-[15px] text-ink">No limit<span className="block text-[13px] text-muted tabular-nums">{b.used} taken this year</span></p>
            )}
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Request leave</h2>
        <RequestForm types={types.map((t) => ({ id: t.id, name: t.name }))} />
      </Card>

      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">My requests</h2>
        {mine.length === 0 ? <p className="text-muted">No requests yet.</p> : (
          <ul className="divide-y divide-line">
            {mine.map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-ink">{r.type} · <span className="tabular-nums">{r.days} day{r.days === 1 ? "" : "s"}</span></p>
                    <p className="text-[13px] text-muted">{span(r.start, r.end)}</p>
                  </div>
                  <span className="flex items-center gap-3">{r.state === "PENDING" ? <CancelButton id={r.id} /> : null}<LeaveChip state={r.state} /></span>
                </div>
                {r.note ? <p className="mt-1 text-[13px] text-muted">Note from your manager: {r.note}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Calendar</h2>
        <FeedLink existing={hasFeed} />
      </Card>
    </div>
  );
}
