import { describe, expect, it } from "vitest";
import { csvCell, parseCsv, toCsv } from "./csv";

describe("csv", () => {
  it("round-trips quotes, commas and new lines", () => {
    const rows = [["name", "note"], ["Rafiq, Hasan", 'said "hi"\nbye'], ["", "x"]];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("-5")).toBe("'-5");
  });
  it("skips blank lines and a BOM", () => {
    expect(parseCsv("﻿a,b\r\n\r\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});
