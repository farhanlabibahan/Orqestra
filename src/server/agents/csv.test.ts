import { expect, it } from "vitest";
import { csvCell, parseCsv } from "./csv";

it("reads UTF-8 BOM, CRLF, escaped quotes, commas, and newlines in quoted data", () => {
  expect(parseCsv('\uFEFFname,notes\r\n"Rahman, Amina","Line 1\nLine ""2"""\r\n'))
    .toEqual([["name", "notes"], ["Rahman, Amina", 'Line 1\nLine "2"']]);
  expect(() => parseCsv('name\n"missing')).toThrow("closing quote");
  expect(() => parseCsv('name\n"extra"text')).toThrow("quotation marks");
});

it("escapes exported fields and prevents their evaluation as spreadsheet formulas", () => {
  expect(csvCell("Amina, Rahman")).toBe('"Amina, Rahman"');
  expect(csvCell("=1+1")).toBe("'=1+1");
});
