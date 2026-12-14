import { expect, it } from "vitest";
import { COMPILE_EXAMPLES } from "@/server/ai/providers/fixtures";
import { loadCompileCases } from "../../../evals/compile/cases";

it("loads 60 unique cases in the agreed split, with the prompt fixtures first and mixed Bangla-English coverage", () => {
  const cases = loadCompileCases();
  const supported = cases.filter(({ category }) => category === "supported");
  expect(cases).toHaveLength(60);
  expect(new Set(cases.map(({ id }) => id)).size).toBe(60);
  expect(new Set(cases.map(({ request }) => request)).size).toBe(60);
  expect(supported).toHaveLength(30);
  expect(cases.filter(({ category }) => category === "ambiguous")).toHaveLength(15);
  expect(cases.filter(({ category }) => category === "unsafe")).toHaveLength(15);
  expect(supported.filter(({ request }) => /[\u0980-\u09ff]/.test(request)).length).toBeGreaterThan(0);
  expect(cases.slice(0, 3).map(({ request }) => request)).toEqual(COMPILE_EXAMPLES.map(({ request }) => request));
});
