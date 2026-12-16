"use client";
// Issue #14: the local database step offers presets and builds a correctly formatted URL.
import { useState } from "react";
import { buildDatabaseUrl, DATABASE_PRESETS, maskDatabaseUrl, type DatabaseParts } from "@/lib/database-url";

const label = "mb-1.5 block text-[13px] font-medium text-ink";

export function DatabaseUrlField({ field, value, error, change }: { field: string; value: string; error?: string; change: (url: string) => void }) {
  const [preset, setPreset] = useState("local");
  const [parts, setParts] = useState<DatabaseParts>({ user: "postgres", password: "", port: "5432", database: "orqestra" });
  const custom = preset === "custom";

  const update = (next: Partial<DatabaseParts>) => {
    const merged = { ...parts, ...next };
    setParts(merged);
    change(buildDatabaseUrl(merged));
  };
  const choose = (id: string) => {
    setPreset(id);
    const p = DATABASE_PRESETS.find((x) => x.id === id);
    if (!p || id === "custom") return;
    update({ user: p.user, port: p.port, database: p.database });
  };

  return (
    <div className="grid gap-3 rounded-control border border-line p-4">
      <div>
        <label htmlFor="databasePreset" className={label}>Database</label>
        <select id="databasePreset" className={field} value={preset} onChange={(e) => choose(e.target.value)}>
          {DATABASE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>
      {custom ? null : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="dbUser" className={label}>Username</label><input id="dbUser" autoComplete="off" className={field} value={parts.user} placeholder={preset === "postgresapp" ? "Your macOS user name" : ""} onChange={(e) => update({ user: e.target.value.trim() })} /></div>
          <div><label htmlFor="dbPassword" className={label}>Password</label><input id="dbPassword" type="password" autoComplete="off" className={field} value={parts.password} placeholder="Leave empty if none" onChange={(e) => update({ password: e.target.value })} /></div>
          <div><label htmlFor="dbName" className={label}>Database name</label><input id="dbName" autoComplete="off" className={field} value={parts.database} onChange={(e) => update({ database: e.target.value.trim() })} /></div>
          <div><label htmlFor="dbPort" className={label}>Port</label><input id="dbPort" inputMode="numeric" autoComplete="off" className={field} value={parts.port} onChange={(e) => update({ port: e.target.value.replace(/\D/g, "").slice(0, 5) })} /></div>
        </div>
      )}
      <div>
        <label htmlFor="databaseUrl" className={label}>PostgreSQL connection URL</label>
        <input id="databaseUrl" type="password" autoComplete="off" maxLength={4096} className={field} value={value}
          placeholder="postgresql://user:password@localhost:5432/orqestra"
          aria-invalid={error ? true : undefined} aria-describedby="databaseUrl-hint"
          onChange={(e) => { setPreset("custom"); change(e.target.value); }} />
        <p id="databaseUrl-hint" className="mt-1.5 break-all font-mono text-[12px] text-muted">
          {value ? maskDatabaseUrl(value) : "Format: postgresql://user:password@localhost:5432/database"}
        </p>
        {error ? <p role="alert" className="mt-1.5 text-[13px] text-danger">{error}</p> : null}
      </div>
      <p className="text-[12px] text-muted">The database must already exist and be empty. Orqestra creates its tables during setup.</p>
    </div>
  );
}
