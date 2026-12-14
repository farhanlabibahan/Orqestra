"use client";
// Scorecard (M14, FR-M14-02). Owner: Person C. Every criterion is rated 1 to 4, plus an overall recommendation.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addScorecardAction } from "@/app/(app)/hiring/actions";
import { Button } from "@/components/ui/Button";
import { labelCls, textareaCls } from "./fields";

const SCALE = [1, 2, 3, 4] as const;

function Scale({ name, legend, labels }: { name: string; legend: string; labels: Record<number, string> }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[14px] font-medium text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {SCALE.map((n) => (
          <label key={n} className="flex cursor-pointer items-center gap-2 rounded-control border border-line px-3 py-1.5 text-[13px] text-ink has-[:checked]:border-brand has-[:checked]:bg-tint">
            <input type="radio" name={name} value={n} required />
            {n} · {labels[n]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ScorecardForm({
  applicationId, criteria, ratingLabels, recommendationLabels,
}: { applicationId: string; criteria: { id: string; label: string }[]; ratingLabels: Record<number, string>; recommendationLabels: Record<number, string> }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const r = await addScorecardAction({
            applicationId,
            ratings: Object.fromEntries(criteria.map((c) => [c.id, fd.get(`r-${c.id}`)])),
            recommendation: fd.get("recommendation"),
            notes: String(fd.get("notes") ?? ""),
          });
          if (!r.ok) return setError(r.error);
          router.refresh();
        });
      }}
    >
      {criteria.map((c) => (
        <Scale key={c.id} name={`r-${c.id}`} legend={c.label} labels={ratingLabels} />
      ))}
      <Scale name="recommendation" legend="Overall recommendation" labels={recommendationLabels} />
      <div>
        <label className={labelCls} htmlFor="sc-notes">Notes (private to the hiring team)</label>
        <textarea id="sc-notes" name="notes" rows={4} maxLength={4000} className={textareaCls} />
      </div>
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save scorecard"}</Button>
    </form>
  );
}
