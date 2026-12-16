"use client";
import { Mail, UserCheck, UserX } from "lucide-react";
import { useState, useTransition } from "react";
import { resendInviteAction, setActiveAction, updateEmployeeAction, type FormState } from "@/app/(app)/employees/actions";
import { Button } from "@/components/ui/Button";
import { LinkBox } from "./LinkBox";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand";
type Opt = { id: string; label: string };

export function EmployeeEditor({ id, title, departmentId, managerId, role, isOwner, departments, managers, roles }: {
  id: string; title: string; departmentId: string; managerId: string; role: string; isOwner: boolean;
  departments: Opt[]; managers: Opt[]; roles: string[];
}) {
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  const label = "mb-1.5 block text-[13px] font-medium text-ink";
  return (
    <form
      action={(fd) => start(async () => setState(await updateEmployeeAction(id, {}, fd)))}
      className="grid max-w-[640px] gap-4 sm:grid-cols-2"
    >
      <div><label className={label} htmlFor="title">Job title</label><input id="title" name="title" defaultValue={title} required className={field} /></div>
      <div>
        <label className={label} htmlFor="role">Role</label>
        {isOwner || roles.length === 0 ? <input id="role" readOnly value={role === "SUPER_ADMIN" ? "Super Admin" : role === "ADMIN" ? "HR Admin" : "Employee"} className={field} /> : (
          <select id="role" name="role" defaultValue={role} className={field}>{roles.map((r) => <option key={r} value={r}>{r === "SUPER_ADMIN" ? "Super Admin" : r === "ADMIN" ? "HR Admin" : "Employee"}</option>)}</select>
        )}
      </div>
      <div>
        <label className={label} htmlFor="departmentId">Department</label>
        <select id="departmentId" name="departmentId" defaultValue={departmentId} className={field}><option value="">None</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
      </div>
      <div>
        <label className={label} htmlFor="managerId">Manager</label>
        <select id="managerId" name="managerId" defaultValue={managerId} className={field}><option value="">None</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save changes"}</Button>
        {state.ok ? <span className="text-[13px] text-success">Saved</span> : null}
        {state.error ? <span role="alert" className="text-[13px] text-danger">{state.error}</span> : null}
      </div>
    </form>
  );
}

export function AccountActions({ userId, employeeId, active, invited, isOwner, isSelf }: { userId: string; employeeId: string; active: boolean; invited: boolean; isOwner: boolean; isSelf: boolean }) {
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={pending} leading={<Mail size={16} aria-hidden />} onClick={() => start(async () => setState(await resendInviteAction(userId)))}>
          {invited ? "Send invite again" : "Send password reset"}
        </Button>
        {!isOwner && !isSelf ? (
          active ? (
            <Button variant="destructive" disabled={pending} leading={<UserX size={16} aria-hidden />} onClick={() => start(async () => setState(await setActiveAction(userId, employeeId, false)))}>Deactivate</Button>
          ) : (
            <Button variant="secondary" disabled={pending} leading={<UserCheck size={16} aria-hidden />} onClick={() => start(async () => setState(await setActiveAction(userId, employeeId, true)))}>Reactivate</Button>
          )
        ) : null}
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
      {state.ok && state.emailed ? <p className="text-[13px] text-success">Email sent.</p> : null}
      {state.link ? <LinkBox link={state.link} reset={!invited} /> : null}
    </div>
  );
}
