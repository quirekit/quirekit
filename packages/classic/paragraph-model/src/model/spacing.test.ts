import { describe, expect, it } from "vitest";
import {
  resolveWordParagraphBlockSpacing,
  resolveWordParagraphLineMetrics
} from "./spacing";

describe("Word paragraph spacing projection", () => {
  it("keeps the Word fixed baseline when the font exceeds its line box", () => {
    expect(resolveWordParagraphLineMetrics(
      { rule: "exact", value: 150 }, 20, 15
    )).toEqual({ lineHeight: 10, baselineOffset: 8, mode: "exact" });
  });
  it("projects auto spacing from 240ths of the natural line", () => {
    expect(
      resolveWordParagraphLineMetrics(
        { rule: "auto", value: 360 },
        20,
        15
      )
    ).toEqual({
      lineHeight: 30,
      baselineOffset: 15,
      mode: "minimum"
    });
    // A compressed line loses its room above the text.
    expect(resolveWordParagraphLineMetrics({ rule: "auto", value: 180 }, 20, 15)).toMatchObject({ lineHeight: 15, baselineOffset: 10 });
  });

  it("keeps exact and at-least physical rules distinct", () => {
    expect(
      resolveWordParagraphLineMetrics(
        { rule: "exact", value: 360 },
        20,
        15
      )
    ).toEqual({
      lineHeight: 24,
      baselineOffset: expect.closeTo(19.2, 10),
      mode: "exact"
    });
    expect(
      resolveWordParagraphLineMetrics(
        { rule: "atLeast", value: 180 },
        20,
        15
      )
    ).toEqual({
      lineHeight: 20,
      baselineOffset: 15,
      mode: "minimum"
    });
    // The space a minimum adds goes above the text.
    expect(resolveWordParagraphLineMetrics({ rule: "atLeast", value: 450 }, 20, 15).baselineOffset).toBe(25);
  });

  it("projects paragraph before and after twips into CSS pixels", () => {
    expect(
      resolveWordParagraphBlockSpacing({
        before: { unit: "dxa", value: 120 },
        beforeLines: null,
        beforeAutoSpacing: null,
        after: { unit: "dxa", value: 240 },
        afterLines: null,
        afterAutoSpacing: null,
        line: null
      }, 20)
    ).toEqual({ before: 8, after: 16 });
  });

  it("lets non-zero line-unit spacing override physical paragraph spacing", () => {
    expect(
      resolveWordParagraphBlockSpacing({
        before: { unit: "dxa", value: 159 },
        beforeLines: 50,
        beforeAutoSpacing: false,
        after: { unit: "dxa", value: 240 },
        afterLines: 25,
        afterAutoSpacing: null,
        line: null
      } as never, 20.8)
    ).toEqual({ before: 10.4, after: 5.2 });
  });

  it("counts 12pt per line where the section has no line grid", () => {
    expect(resolveWordParagraphBlockSpacing({
      before: null, beforeLines: 200, beforeAutoSpacing: null,
      after: null, afterLines: 50, afterAutoSpacing: null, line: { rule: "auto", value: 480 }
    })).toEqual({ before: 32, after: 8 });
  });

  it("gives an automatic side 14pt whatever its numeric values say", () => {
    expect(
      resolveWordParagraphBlockSpacing({
        before: { unit: "dxa", value: 100 },
        beforeLines: 50,
        beforeAutoSpacing: true,
        after: { unit: "dxa", value: 100 },
        afterLines: null,
        afterAutoSpacing: true,
        line: null
      } as never, 63.6)
    ).toEqual({ before: 280 / 15, after: 280 / 15 });
  });

  it("keeps physical spacing when a line-unit value is zero", () => {
    expect(
      resolveWordParagraphBlockSpacing({
        before: { unit: "dxa", value: 159 },
        beforeLines: 0,
        beforeAutoSpacing: null,
        after: null,
        afterLines: null,
        afterAutoSpacing: null,
        line: null
      } as never, 63.6)
    ).toEqual({ before: 10.6, after: 0 });
  });
});
