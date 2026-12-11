"use client";

import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { MAX_CRITERIA, MIN_CRITERIA, protectedWarning, type Criterion } from "@/server/hiring/criteria";
import { inputCls } from "./fields";

export type EditableCriterion = Pick<Criterion, "label" | "must"> & { id?: string };

export function CriteriaEditor({ value, onChange }: { value: EditableCriterion[]; onChange: (next: EditableCriterion[]) => void }) {
  const set = (i: number, patch: Partial<EditableCriterion>) => onChange(value.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const tooFew = value.length < MIN_CRITERIA;

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-[14px] font-medium text-ink">Criteria</span>
        <span className={`text-[13px] ${tooFew ? "text-warning" : "text-muted"}`}>
          {value.length} of {MIN_CRITERIA} to {MAX_CRITERIA}
        </span>
      </div>
      <ul className="space-y-3">
        {value.map((c, i) => {
          const warning = protectedWarning(c.label);
          return (
            <li key={i}>
              <div className="flex items-center gap-2">
                <input
                  aria-label={`Criterion ${i + 1}`}
                  aria-invalid={warning ? true : undefined}
                  className={`${inputCls} ${warning ? "border-warning" : ""}`}
                  value={c.label}
                  maxLength={160}
                  placeholder="A skill or task, for example: Handles escalated customer issues"
                  onChange={(e) => set(i, { label: e.target.value })}
                />
                <label className="flex shrink-0 items-center gap-2 text-[14px] text-ink">
                  <input type="checkbox" checked={c.must} onChange={(e) => set(i, { must: e.target.checked })} />
                  Must have
                </label>
                <IconButton
                  label={`Remove criterion ${i + 1}`}
                  icon={<Trash2 size={16} aria-hidden />}
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                />
              </div>
              {warning ? (
                <p role="alert" className="mt-1 flex items-start gap-1.5 text-[13px] text-warning">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
                  {warning}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Button
        variant="secondary"
        className="mt-3"
        leading={<Plus size={16} aria-hidden />}
        disabled={value.length >= MAX_CRITERIA}
        onClick={() => onChange([...value, { label: "", must: false }])}
      >
        Add criterion
      </Button>
    </div>
  );
}
