import { describe, expect, it } from "vitest";
import { buildEvidenceItems, coverage, coverageText, deriveStatus, EvidenceItem, parseEvidenceItems } from "./evidence-status";

const sources = [{ id: "d1", type: "resume", text: "Supervised 6 agents and ran daily briefings. Used Freshdesk for all tickets." }];

describe("deriveStatus (FR-M10-04)", () => {
  it("supported and quote found in the named source gives SELF_REPORTED", () => {
    expect(deriveStatus({ supported: true, quote: "Supervised 6 agents and ran daily briefings", sourceId: "d1" }, sources)).toBe("SELF_REPORTED");
  });
  it("supported but quote not in the source gives NEEDS_VERIFICATION", () => {
    expect(deriveStatus({ supported: true, quote: "Supervised 12 agents across three sites", sourceId: "d1" }, sources)).toBe("NEEDS_VERIFICATION");
  });
  it("supported but naming an unknown source gives NEEDS_VERIFICATION", () => {
    expect(deriveStatus({ supported: true, quote: "Supervised 6 agents and ran daily briefings", sourceId: "nope" }, sources)).toBe("NEEDS_VERIFICATION");
  });
  it("supported with no quote gives NEEDS_VERIFICATION", () => {
    expect(deriveStatus({ supported: true, quote: null, sourceId: "d1" }, sources)).toBe("NEEDS_VERIFICATION");
  });
  it("not supported gives MISSING, whatever the quote says", () => {
    expect(deriveStatus({ supported: false, quote: "Supervised 6 agents and ran daily briefings", sourceId: "d1" }, sources)).toBe("MISSING");
  });
});

describe("buildEvidenceItems", () => {
  const criteria = [
    { id: "c1", label: "Leads a team", must: true },
    { id: "c2", label: "Uses a ticketing tool", must: false },
    { id: "c3", label: "Writes help articles", must: false },
  ];

  it("keeps the job's order, marks left-out criteria MISSING, and stores no score", () => {
    const items = buildEvidenceItems(
      criteria,
      [
        { id: "c2", supported: true, quote: "Used Freshdesk for all tickets.", sourceId: "d1" },
        { id: "c1", supported: true, quote: "Supervised 6 agents and ran daily briefings.", sourceId: "d1" },
      ],
      sources,
    );
    expect(items.map((i) => [i.id, i.status])).toEqual([
      ["c1", "SELF_REPORTED"],
      ["c2", "SELF_REPORTED"],
      ["c3", "MISSING"],
    ]);
    expect(items[2]).toMatchObject({ quote: null, sourceId: null, sourceType: null });
    expect(items[0]).toMatchObject({ sourceType: "document", sourceId: "d1", verifiedById: null, verifiedAt: null });
    for (const i of items) {
      expect(Object.keys(i).some((k) => /score|rank|percent|recommend/i.test(k))).toBe(false);
      expect(() => EvidenceItem.parse(i)).not.toThrow();
    }
  });

  it("ignores model items for criteria the job does not have", () => {
    const items = buildEvidenceItems(criteria.slice(0, 1), [{ id: "zz", supported: true, quote: "x", sourceId: "d1" }], sources);
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("MISSING");
  });
});

describe("coverage (FR-M10-08)", () => {
  it("counts SELF_REPORTED and VERIFIED as sourced", () => {
    const c = coverage([
      { status: "SELF_REPORTED" },
      { status: "VERIFIED" },
      { status: "SELF_REPORTED" },
      { status: "SELF_REPORTED" },
      { status: "NEEDS_VERIFICATION" },
      { status: "MISSING" },
    ]);
    expect(c).toEqual({ sourced: 4, total: 6 });
    expect(coverageText(c)).toBe("4 of 6 sourced");
  });
});

describe("parseEvidenceItems (validated on read)", () => {
  it("reads the seed fixture shape, turning an empty quote into null", () => {
    const items = parseEvidenceItems([
      { id: "c3", label: "Writes", must: false, status: "MISSING", quote: "", sourceType: null, sourceId: null, verifiedById: null, verifiedAt: null },
    ]);
    expect(items[0].quote).toBeNull();
  });
  it("throws on an unknown status or a missing field", () => {
    expect(() => parseEvidenceItems([{ id: "c1", label: "x", must: true, status: "GREAT" }])).toThrow();
    expect(() => parseEvidenceItems("nope")).toThrow();
  });
});
