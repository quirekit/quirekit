import { describe, expect, it } from "vitest";
import { Schema } from "@quirekit/pm";
import { applyWordTableUprightPlacement, isWordTableInVerticalSection, readWordVerticalSectionSignature } from "./upright";

// Minimal sections, tables and paragraphs: only the node names and the section direction matter here.
const schema = new Schema({ nodes: {
  doc: { content: "wordSection+" }, text: {},
  wordSection: { content: "block+", attrs: { textDirection: { default: null } } },
  paragraph: { content: "text*", group: "block" },
  wordTable: { content: "wordTableRow+", group: "block" }, wordTableRow: { content: "wordTableCell+" },
  wordTableCell: { content: "block+" }
} });
const node = schema.node.bind(schema);
const cellTable = node("wordTable", null, [node("wordTableRow", null, [node("wordTableCell", null, [node("paragraph")])])]);
const outer = node("wordTable", null, [node("wordTableRow", null, [node("wordTableCell", null, [cellTable])])]);
const doc = node("doc", null, [node("wordSection", null, [outer]), node("wordSection", { textDirection: "vertical-rl" }, [outer])]);
const verticalTable = doc.child(0).nodeSize + 1;

describe("upright Word tables in vertical sections", () => {
  it("keeps body tables of vertical sections upright, while nested tables follow their cell", () => {
    expect(isWordTableInVerticalSection(doc, 1)).toBe(false);
    expect(isWordTableInVerticalSection(doc, verticalTable)).toBe(true);
    expect(isWordTableInVerticalSection(doc, verticalTable + 3)).toBe(false);
    expect(readWordVerticalSectionSignature(doc)).toBe(":vertical-1");
  });

  it("anchors an unpositioned table at its line and keeps an authored position", () => {
    const source = { floating: null } as unknown as Parameters<typeof applyWordTableUprightPlacement>[0];
    expect(applyWordTableUprightPlacement(source).floating).toMatchObject({ upright: true, wrapMode: "around", vertical: { reference: "text", offset: 0 } });
    const floating = { horizontal: { reference: "page", offset: 40, alignment: null } };
    expect(applyWordTableUprightPlacement({ floating } as unknown as typeof source).floating).toMatchObject({ ...floating, upright: true });
  });
});
