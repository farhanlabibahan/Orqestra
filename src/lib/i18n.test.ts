import { describe, expect, it } from "vitest";
import bn from "@/messages/bn.core.json";
import en from "@/messages/en.core.json";
import { t } from "@/lib/i18n";

const E = en as Record<string, string>;
const B = bn as Record<string, string>;
const OWNED = /^(attendance|leave|exit|status)\./;
const owned = (o: Record<string, string>) => Object.keys(o).filter((k) => OWNED.test(k));
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("core catalogues stay in step", () => {
  it("has the same attendance./leave./exit./status. keys in en and bn", () => {
    expect(owned(B).sort()).toEqual(owned(E).sort());
    expect(owned(E).length).toBeGreaterThan(100);
  });
  it("uses the same {placeholders} in both languages", () => {
    for (const k of owned(E)) expect({ k, v: vars(B[k] ?? "") }).toEqual({ k, v: vars(E[k]) });
  });
  it("has no empty Bangla value", () => {
    for (const k of Object.keys(B)) expect({ k, empty: B[k].trim() === "" }).toEqual({ k, empty: false });
  });
  it("translates with placeholders and falls back to English", () => {
    expect(t("leave.days_other", "bn", { n: 3 })).toBe("3 দিন");
    expect(t("leave.days_other", "en", { n: 3 })).toBe("3 days");
    expect(t("no.such.key", "bn")).toBe("no.such.key");
  });
});
