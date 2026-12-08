"use client";
import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { createEmployeeAction, type FormState } from "@/app/(app)/employees/actions";
import { LinkBox } from "./LinkBox";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand";
type Opt = { id: string; label: string };

export function EmployeeForm({ departments, managers, roles }: { departments: Opt[]; managers: Opt[]; roles: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createEmployeeAction, {});
  if (state.ok && state.link) {
    return (
      <div className="flex max-w-[560px] flex-col gap-4">
        <p className="text-ink">The account is created.</p>
        <LinkBox link={state.link} />
        <Link href="/employees" className="text-brand-strong underline underline-offset-4">Back to employees</Link>
      </div>
    );
  }
  const label = "mb-1.5 block text-[13px] font-medium text-ink";
  return (
    <form action={action} className="grid max-w-[640px] gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className={label} htmlFor="name">Full name</label><input id="name" name="name" required className={field} /></div>
      <div className="sm:col-span-2"><label className={label} htmlFor="email">Work email</label><input id="email" name="email" type="email" required className={field} /></div>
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
      <div>
        <label className={label} htmlFor="role">Role</label>
        <select id="role" name="role" className={field} defaultValue="EMPLOYEE">{roles.map((r) => <option key={r} value={r}>{r.charAt(0) + r.slice(1).toLowerCase()}</option>)}</select>
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger sm:col-span-2">{state.error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-control bg-action px-5 text-[15px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">
          <UserPlus size={16} aria-hidden />{pending ? "Creating" : "Create and invite"}
        </button>
      </div>
    </form>
  );
}
