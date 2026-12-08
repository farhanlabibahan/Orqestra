"use client";
// First-run setup form (Plan 5.1). Owner: Person A.
import { useActionState, useState } from "react";
import { INDUSTRIES, SIZE_BANDS } from "@/lib/setup-schema";
import { submitSetup, type SetupState } from "./actions";

const initial: SetupState = {};

const inputCls =
  "h-10 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink placeholder:text-muted focus:border-brand focus:outline-none aria-[invalid=true]:border-danger";
const labelCls = "flex flex-col gap-1.5 text-[13px] font-medium text-ink";

function Field({
  name,
  label,
  error,
  children,
  hint,
}: {
  name: string;
  label: string;
  error?: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-[13px] font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-[12px] text-muted">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState(submitSetup, initial);
  const [preview, setPreview] = useState<string | null>(null);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-8" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-control border border-danger bg-surface px-4 py-3 text-[14px] text-danger">
          {state.error}
        </p>
      ) : null}

      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-2 text-[18px] font-semibold text-ink md:col-span-2">Company</legend>

        <div className="md:col-span-2">
          <Field name="name" label="Company name" error={fe.name}>
            <input id="name" name="name" required aria-invalid={Boolean(fe.name)} className={inputCls} autoComplete="organization" />
          </Field>
        </div>
        <Field name="legalName" label="Legal name (optional)" error={fe.legalName} hint="As it appears on registration papers">
          <input id="legalName" name="legalName" className={inputCls} aria-invalid={Boolean(fe.legalName)} />
        </Field>
        <Field name="industry" label="Industry" error={fe.industry}>
          <select id="industry" name="industry" className={inputCls} defaultValue="">
            <option value="">Choose one</option>
            {INDUSTRIES.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </Field>
        <Field name="sizeBand" label="Number of employees" error={fe.sizeBand}>
          <select id="sizeBand" name="sizeBand" className={inputCls} defaultValue="">
            <option value="">Choose one</option>
            {SIZE_BANDS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field name="phone" label="Phone (optional)" error={fe.phone}>
          <input id="phone" name="phone" type="tel" className={inputCls} autoComplete="tel" />
        </Field>
        <div className="md:col-span-2">
          <Field name="address" label="Address (optional)" error={fe.address}>
            <input id="address" name="address" className={inputCls} autoComplete="street-address" />
          </Field>
        </div>
        <div className="md:col-span-2">
          <Field name="website" label="Website (optional)" error={fe.website} hint="Starts with https://">
            <input id="website" name="website" type="url" className={inputCls} aria-invalid={Boolean(fe.website)} />
          </Field>
        </div>

        <div className="md:col-span-2 flex items-center gap-4">
          <span
            aria-hidden
            className="inline-flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-chip text-[12px] text-muted"
          >
            {preview ? <img src={preview} alt="" className="size-full object-cover" /> : "Logo"}
          </span>
          <Field name="logo" label="Company logo (optional)" error={fe.logo} hint="PNG, JPEG or WebP, up to 2 MB. Shown in a circle.">
            <input
              id="logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="text-[14px] file:mr-3 file:rounded-control file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-ink hover:file:bg-tint"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0];
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-2 text-[18px] font-semibold text-ink md:col-span-2">Working hours</legend>
        <Field name="workStart" label="Work starts at" error={fe.workStart} hint="Local time in Dhaka. Late after a 15-minute grace period.">
          <input id="workStart" name="workStart" type="time" defaultValue="09:30" required className={inputCls} />
        </Field>
      </fieldset>

      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-2 text-[18px] font-semibold text-ink md:col-span-2">Owner account</legend>
        <Field name="ownerName" label="Your name" error={fe.ownerName}>
          <input id="ownerName" name="ownerName" required className={inputCls} autoComplete="name" aria-invalid={Boolean(fe.ownerName)} />
        </Field>
        <Field name="ownerEmail" label="Work email" error={fe.ownerEmail}>
          <input id="ownerEmail" name="ownerEmail" type="email" required className={inputCls} autoComplete="email" aria-invalid={Boolean(fe.ownerEmail)} />
        </Field>
        <Field name="password" label="Password" error={fe.password} hint="At least 12 characters">
          <input id="password" name="password" type="password" required minLength={12} className={inputCls} autoComplete="new-password" aria-invalid={Boolean(fe.password)} />
        </Field>
        <Field name="confirmPassword" label="Confirm password" error={fe.confirmPassword}>
          <input id="confirmPassword" name="confirmPassword" type="password" required className={inputCls} autoComplete="new-password" aria-invalid={Boolean(fe.confirmPassword)} />
        </Field>
      </fieldset>

      <div className="flex items-center justify-between gap-4 border-t border-line pt-6">
        <p className="max-w-[44ch] text-[13px] text-muted">
          The password is stored only as a bcrypt hash. You can add more people and a second Admin after setup.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="h-10 shrink-0 rounded-control bg-action px-5 font-medium text-on-action transition-colors duration-fast ease-standard hover:bg-[#2e3437] disabled:bg-chip disabled:text-muted"
        >
          {pending ? "Saving…" : "Create company"}
        </button>
      </div>
    </form>
  );
}
