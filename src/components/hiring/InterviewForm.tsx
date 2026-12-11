"use client";
// Schedule an interview (M14, FR-M14-03, -04). Owner: Person C. Time is entered in Dhaka time and stored in UTC.
// Each person shows their interview count for the next 14 days, so load can be spread.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { scheduleInterviewAction } from "@/app/(app)/hiring/actions";
import { Button } from "@/components/ui/Button";
import { inputCls, labelCls } from "./fields";

type Person = { id: string; name: string; role: string; upcoming: number };

export function InterviewForm({ applicationId, people }: { applicationId: string; people: Person[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const form = e.currentTarget;
        setError(null);
        setDone(false);
        start(async () => {
          const r = await scheduleInterviewAction({
            applicationId,
            when: String(fd.get("when") ?? ""),
            mode: String(fd.get("mode") ?? "video") as "video",
            interviewerIds: fd.getAll("interviewer").map(String),
          });
          if (!r.ok) return setError(r.error);
          form.reset();
          setDone(true);
          router.refresh();
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="iv-when">Date and time (Dhaka)</label>
          <input id="iv-when" name="when" type="datetime-local" required className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="iv-mode">Format</label>
          <select id="iv-mode" name="mode" defaultValue="video" className={inputCls}>
            <option value="video">Video call</option>
            <option value="onsite">On site</option>
            <option value="phone">Phone</option>
          </select>
        </div>
      </div>
      <fieldset>
        <legend className={labelCls}>Interviewers (up to 5)</legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {people.map((p) => (
            <li key={p.id}>
              <label className="flex items-center gap-2 text-[14px] text-ink">
                <input type="checkbox" name="interviewer" value={p.id} />
                <span>{p.name}</span>
                <span className="text-[13px] text-muted">
                  {p.upcoming === 0 ? "no interviews" : p.upcoming === 1 ? "1 interview" : `${p.upcoming} interviews`} in 14 days
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
      {done ? <p role="status" className="text-[14px] text-success">Interview scheduled.</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Scheduling..." : "Schedule interview"}</Button>
    </form>
  );
}
