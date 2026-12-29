import { describe, expect, it } from "vitest";
import { formatNumber } from "./format";
import { numberFormats } from "./names";
import type { NumberFormat } from "./types";
import observedFormats from "../testing/fixtures/zero-formats.json" with { type: "json" };
import observedLanguages from "../testing/fixtures/zero-languages.json" with { type: "json" };

const formats = observedFormats.results as { format: NumberFormat | "bullet"; value: number; reference: string }[];
const languages = observedLanguages.results as { language: string; format: NumberFormat; value: number; reference: string }[];

describe("independently observed zero numbering boundary", () => {
  it("covers every lexical format exactly once", () => {
    expect(formats.map(row => row.format).sort()).toEqual([...numberFormats, "bullet"].sort());
    expect(new Set(formats.map(row => row.format)).size).toBe(63);
  });

  for (const row of formats.filter(row => row.format !== "bullet")) {
    it(`formats zero for ${row.format}`, () => {
      expect(formatNumber(row.format as NumberFormat, 0)).toBe(row.reference);
    });
  }

  for (const row of languages) {
    it(`formats ${row.format} zero in ${row.language}`, () => {
      expect(formatNumber(row.format, 0, {
        language: { value: row.language, eastAsia: row.language, bidi: row.language }
      })).toBe(row.reference);
    });
  }

  it.each([
    ["α, β, γ, ...", ""],
    ["00001, 00002, 00003, ...", "00000"],
    ["0001, 0002, 0003, ...", "0000"],
    ["001, 002, 003, ...", "000"],
    ["A, Ç, Ĝ, ...", ""],
    ["a, ç, ĝ, ...", ""],
    ["unknown", "0"]
  ])("keeps zero within custom expression %s", (customFormat, expected) => {
    expect(formatNumber("custom", 0, { customFormat })).toBe(expected);
  });

  it.each([-1, -0.5, 0.5, Number.NaN, Infinity])("rejects invalid counter %s", value => {
    expect(() => formatNumber("decimal", value)).toThrow(RangeError);
  });
});
