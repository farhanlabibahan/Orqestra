"use client";
import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createEmployeeAction, type FormState } from "@/app/(app)/employees/actions";
import { LinkBox } from "./LinkBox";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand";
type Opt = { id: string; label: string };

export function EmployeeForm({ departments, managers, roles, applications }: {
  departments: Opt[]; managers: Opt[]; roles: readonly string[]; applications: (Opt & { email: string })[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createEmployeeAction, {});
  const [role, setRole] = useState("EMPLOYEE");
  const [applicationId, setApplicationId] = useState("");
  const [mailboxConfirmed, setMailboxConfirmed] = useState(false);
  const [contactConfirmed, setContactConfirmed] = useState(false);
  const selected = role === "EMPLOYEE" ? applications.find((application) => application.id === applicationId) : undefined;
  if (state.ok && state.employeeId) {
    return (
      <div className="flex max-w-[560px] flex-col gap-4">
        <p role="status" className="text-ink">{state.emailed ? "Activation email sent to the verified onboarding contact." : "The account is pending activation."}</p>
        {state.error ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
        {state.link ? <>
          <p className="text-sm text-ink">Share the company address and this link only with the verified onboarding contact.</p>
          <LinkBox link={state.link} />
        </> : null}
        <Link href={`/employees/${state.employeeId}`} className="text-brand-strong underline underline-offset-4">Open employee record</Link>
      </div>
    );
  }
  const label = "mb-1.5 block text-[13px] font-medium text-ink";
  return (
    <form action={action} className="grid max-w-[640px] gap-4 sm:grid-cols-2">
      <div>
        <label className={label} htmlFor="role">Role</label>
        <select id="role" name="role" className={field} value={role} onChange={(e) => { setRole(e.target.value); setApplicationId(""); setContactConfirmed(false); }}>
          {roles.map((r) => <option key={r} value={r}>{r === "ADMIN" ? "HR Admin" : "Employee"}</option>)}
        </select>
      </div>
      {role === "EMPLOYEE" && applications.length > 0 ? (
        <div>
          <label className={label} htmlFor="onboardingApplicationId">Hired application (optional)</label>
          <select id="onboardingApplicationId" name="onboardingApplicationId" className={field} value={applicationId} onChange={(e) => { setApplicationId(e.target.value); setContactConfirmed(false); }}>
            <option value="">No linked application</option>
            {applications.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
      ) : null}
      <div className="sm:col-span-2"><label className={label} htmlFor="name">Full name</label><input id="name" name="name" required className={field} /></div>
      <div><label className={label} htmlFor="email">Company email (sign-in)</label><input id="email" name="email" type="email" autoComplete="off" required className={field} onChange={() => setMailboxConfirmed(false)} /></div>
      <div>
        <label className={label} htmlFor="onboardingEmail">Onboarding contact email</label>
        <input key={selected?.id ?? "unlinked"} id="onboardingEmail" name="onboardingEmail" type="email" autoComplete="off" required defaultValue={selected?.email} readOnly={Boolean(selected)} className={field} onChange={() => setContactConfirmed(false)} />
      </div>
      <label className="flex items-start gap-2 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="mailboxConfirmed" required checked={mailboxConfirmed} onChange={(e) => setMailboxConfirmed(e.target.checked)} className="mt-1" />
        I confirm the company mailbox already exists.
      </label>
      <label className="flex items-start gap-2 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="onboardingContactConfirmed" required checked={contactConfirmed} onChange={(e) => setContactConfirmed(e.target.checked)} className="mt-1" />
        I verified that the recipient can access the onboarding contact email.
      </label>
      <div><label className={label} htmlFor="title">Job title</label><input id="title" name="title" required className={field} /></div>
      <div><label className={label} htmlFor="startDate">Start date</label><input id="startDate" name="startDate" type="date" required className={field} /></div>
      <div>
        <label className={label} htmlFor="departmentId">Department</label>
        <select id="departmentId" name="departmentId" className={field} defaultValue=""><option value="">None</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
      </div>
      <div>
        <label className={label} htmlFor="managerId">Manager</label>
        <select id="managerId" name="managerId" className={field} defaultValue=""><option value="">None</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
      </div>

      {state.error ? <p role="alert" className="text-[13px] text-danger sm:col-span-2">{state.error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-control bg-action px-5 text-[15px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">
          <UserPlus size={16} aria-hidden />{pending ? "Issuing account" : "Issue account and send activation"}
        </button>
      </div>
    </form>
  );
}
