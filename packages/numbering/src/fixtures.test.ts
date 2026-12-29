import { describe, expect, it } from "vitest";
import formats from "../fixtures/formats.json" with { type: "json" };
import sequences from "../fixtures/sequences.json" with { type: "json" };
import { createNumberingCounter, formatNumber, numberFormats, type NumberFormat, type NumberFormatOptions, type NumberingCounted, type NumberingLevel } from "./index";

/** One number format, and the language or expression it is written with. */
interface FormatFixture extends NumberFormatOptions {
  /** Number format. */
  readonly format: NumberFormat;
  /** Numbers with the text of each. */
  readonly cases: readonly { readonly value: number; readonly text: string }[];
}

/**
 * List paragraphs of one text that counts on its own: the body, a header, or all footnotes together.
 *
 * Lists give the start each level counts from in that list, its own override included, and an override is also given as
 * `startOverride` on the first paragraph that uses it, as the DOCX import does.
 */
interface SequenceFixture {
  /** Case name. */
  readonly name: string;
  /** Lists by name; `sharesWith` names the list it counts on from. */
  readonly lists: Readonly<Record<string, { readonly sharesWith?: string; readonly levels: readonly NumberingLevel[] }>>;
  /** Paragraphs in document order; `known` is the current text where it still differs from Word's. */
  readonly items: readonly {
    readonly list: string;
    readonly level: number;
    readonly text: string;
    readonly known?: string;
    readonly startOverride?: number;
    readonly counted?: NumberingCounted;
    readonly checked?: boolean;
  }[];
}

describe("fixtures shared with other implementations", () => {
  it("covers every number format", () => {
    expect(new Set(formats.map(({ format }) => format))).toEqual(new Set(numberFormats));
  });

  it.each(formats as unknown as FormatFixture[])("writes $format $customFormat $language.value", ({ format, cases, ...options }) => {
    expect(cases.map(({ value }) => formatNumber(format, value, options))).toEqual(cases.map(({ text }) => text));
  });

  it.each(sequences as unknown as SequenceFixture[])("counts $name", ({ lists, items }) => {
    const counter = createNumberingCounter();
    const texts = items.map(({ list, ...item }) => {
      const { levels, sharesWith } = lists[list]!;
      return counter.next({ ...item, levels, key: sharesWith ?? list }).text;
    });
    expect(texts).toEqual(items.map(({ text, known }) => known ?? text));
  });
});
