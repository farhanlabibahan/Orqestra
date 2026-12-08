import { describe, expect, it } from "vitest";
import { DEMO_JOB, RESUMES } from "../../../prisma/fixtures/resumes/data";
import { validateCriteria } from "./criteria";
import { evaluationFixture } from "../../../prisma/seed/hiring";
import { access } from "node:fs/promises";
import path from "node:path";

describe("hiring fixtures", () => {
  it("has 8 resumes, each file generated", async () => {
    expect(RESUMES).toHaveLength(8);
    for (const r of RESUMES) await access(path.join(process.cwd(), "prisma", "fixtures", "resumes", `${r.slug}.${r.format}`));
  });

  it("demo criteria pass the guard", () => {
    expect(validateCriteria(DEMO_JOB.criteria).ok).toBe(true);
  });

  it("evaluation fixture: 4 of 6 sourced with verbatim quotes, 1 NEEDS_VERIFICATION", () => {
    const text = RESUMES[1].lines.join("\n");
    const ev = evaluationFixture("app", "doc", text);
    const crit = ev.criteria as unknown as { status: string; quote: string }[];
    expect(crit).toHaveLength(6);
    const sourced = crit.filter((c) => c.status === "SELF_REPORTED");
    expect(sourced).toHaveLength(4);
    for (const c of sourced) expect(text).toContain(c.quote);
    const nv = crit.filter((c) => c.status === "NEEDS_VERIFICATION");
    expect(nv).toHaveLength(1);
    expect(text).not.toContain(nv[0].quote);
    expect(crit.filter((c) => c.status === "MISSING")).toHaveLength(1);
  });
});
