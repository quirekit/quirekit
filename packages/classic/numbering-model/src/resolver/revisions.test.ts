import { Extension, QuireEditor, type QuireJSONContent } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { WordParagraph } from "@quirekit/classic-paragraph-model";
import { afterEach, describe, expect, it } from "vitest";
import { WordNumbering } from "../extension";
import { createDefaultWordNumberingRegistry } from "../model";
import { resolveWordNumberingMarkers } from "./markers";

/** Stands in for the revision package, which owns these paragraph attributes. */
const RevisionCarriers = Extension.create({
  name: "revisionCarriers",
  addGlobalAttributes: () => [{ types: ["paragraph"], attributes: {
    wordParagraphRevision: { default: null, rendered: false }
  } }]
});

const inserted = { wordParagraphRevision: { kind: "paragraph-mark-insertion" } };
const deleted = { wordParagraphRevision: { kind: "paragraph-mark-deletion" } };
const both = { wordParagraphRevision: { kind: "paragraph-mark-deletion", insertion: { kind: "paragraph-mark-insertion" } } };

const editors: QuireEditor[] = [];
afterEach(() => editors.splice(0).forEach(editor => editor.destroy()));

/**
 * @param items - Level and revision attributes of each list paragraph.
 * @returns Resolved markers in document order.
 */
function markers(items: readonly (readonly [level: number, revision?: Record<string, unknown>])[]) {
  const registry = createDefaultWordNumberingRegistry();
  const editor = new QuireEditor({
    extensions: [StarterKit, WordParagraph, WordNumbering, RevisionCarriers],
    content: {
      type: "doc",
      attrs: { wordNumberingRegistry: { ...registry, nums: { one: { id: "one", abstractNumId: "quirekit-decimal" } } } },
      content: items.map(([level, revision]): QuireJSONContent => ({
        type: "paragraph",
        attrs: { wordNumbering: { numId: "one", level, startOverride: null, task: null }, ...revision },
        content: [{ type: "text", text: "x" }]
      }))
    }
  });
  editors.push(editor);
  return [...resolveWordNumberingMarkers(editor.state.doc).values()];
}

/** @param items - List paragraphs. @returns Marker texts. */
const texts = (items: Parameters<typeof markers>[0]) => markers(items).map(marker => marker.text);

describe("numbers of lists with undecided paragraph changes", () => {
  it("keeps the original number of a deleted paragraph and counts the others as accepted", () => {
    expect(texts([[0], [0, inserted], [0, deleted], [0], [0]])).toEqual(["1.", "2.", "2.", "3.", "4."]);
  });

  it("gives a paragraph inserted and then deleted no number, while its text keeps the list indentation", () => {
    const resolved = markers([[0], [0, both], [0]]);
    expect(resolved.map(marker => marker.text)).toEqual(["1.", "", "2."]);
    expect(resolved[1]!.counter).toBeUndefined();
    expect(resolved[1]).toMatchObject({ suffix: resolved[0]!.suffix, indentation: resolved[0]!.indentation });
  });

  it("restarts lower levels separately for the original and the accepted numbers", () => {
    expect(texts([[0], [1], [0, inserted], [1, deleted], [1]])).toEqual(["1.", "1.1.", "2.", "1.2.", "2.1."]);
  });
});
