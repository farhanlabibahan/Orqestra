import { connection } from "next/server";
import { cookies } from "next/headers";
import { DecideRow } from "@/components/leave/DecideRow";
import { LeaveChip } from "@/components/leave/LeaveChip";
import { MarkSeen } from "@/components/leave/MarkSeen";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { fmtDate } from "@/lib/format";
import { listTeamLeave, whoIsAway } from "@/server/hr/leave";
import { allowed } from "@/server/page-access";

export const instant = false;

const span = (a: string, b: string) => (a === b ? fmtDate(a) : `${fmtDate(a)} to ${fmtDate(b)}`);

export default async function TeamLeavePage() {
  await connection();
  if (!(await allowed("leave.decide"))) return <NoAccess />;
  const seen = Number((await cookies()).get("orq_leave_seen")?.value ?? 0);
  const [rows, away] = await Promise.all([listTeamLeave(), whoIsAway(14)]);
  const pending = rows.filter((r) => r.state === "PENDING");
  const rest = rows.filter((r) => r.state !== "PENDING");

  return (
    <div className="flex flex-col gap-6">
      <MarkSeen />
      <PageHeader title="Team leave" />
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Waiting for a decision <span className="font-normal text-muted tabular-nums">({pending.length})</span></h2>
        {pending.length === 0 ? <p className="text-muted">Nothing is waiting.</p> : (
          <ul className="divide-y divide-line">
            {pending.map((r) => (
              <li key={r.id} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-ink">{r.name}
                      {new Date(r.createdAt).getTime() > seen ? <span className="ml-2 rounded-full bg-tint px-2 py-0.5 text-[12px] font-medium text-brand-strong">New</span> : null}
                    </p>
                    <p className="text-[13px] text-muted">{r.type} · {span(r.start, r.end)} · <span className="tabular-nums">{r.days} day{r.days === 1 ? "" : "s"}</span></p>
                    {r.reason ? <p className="mt-1 text-[14px] text-ink">{r.reason}</p> : null}
                  </div>
                  <LeaveChip state={r.state} />
                </div>
                {r.canDecide ? <DecideRow id={r.id} /> : <p className="mt-2 text-[13px] text-muted">Another person decides this one.</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Who is away</h2>
        <ul className="divide-y divide-line">
          {away.map((d) => (
            <li key={d.date} className="grid grid-cols-[120px_1fr] gap-3 py-2.5">
              <span className="text-ink">{fmtDate(d.date)}</span>
              <span className={d.people.length ? "text-ink" : "text-muted"}>{d.people.length ? d.people.join(", ") : "Everyone in"}</span>
            </li>
          ))}
        </ul>
      </Card>

      {rest.length > 0 ? (
        <Card>
          <h2 className="mb-4 text-[17px] font-semibold text-ink">Recent</h2>
          <ul className="divide-y divide-line">
            {rest.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div><p className="text-ink">{r.name}</p><p className="text-[13px] text-muted">{r.type} · {span(r.start, r.end)}</p></div>
                <LeaveChip state={r.state} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
