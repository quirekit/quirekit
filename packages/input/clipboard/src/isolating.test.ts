import { Fragment, Schema, Slice, type Node } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { closeQuireCopiedIsolatingEnds, closeQuireIsolatingEnds } from "./isolating";

const schema = new Schema({ nodes: {
  doc: { content: "block+" },
  text: { group: "inline" },
  paragraph: { group: "block", content: "inline*" },
  table: { group: "block", content: "row+", isolating: true },
  row: { content: "cell+", isolating: true },
  cell: { content: "block+", isolating: true }
} });

/** @param text - Text. @returns A paragraph. */
const paragraph = (text: string): Node => schema.node("paragraph", null, text === "" ? [] : [schema.text(text)]);

/** @param texts - Text of each cell. @returns A table of one row. */
const table = (...texts: string[]): Node =>
  schema.node("table", null, [schema.node("row", null, texts.map(text => schema.node("cell", null, [paragraph(text)])))]);

/** @param nodes - Content. @returns It, open as far as it goes. */
const open = (...nodes: Node[]): Slice => Slice.maxOpen(Fragment.from(nodes));

/** @param slice - A slice. @returns How far it is open on each side. */
const ends = (slice: Slice): readonly number[] => [slice.openStart, slice.openEnd];

describe("closing content at nodes an edit may not cross", () => {
  it("closes a side at a table and leaves text open", () => {
    expect(ends(closeQuireIsolatingEnds(open(table("a", "b"))))).toEqual([0, 0]);
    expect(ends(closeQuireIsolatingEnds(open(paragraph("x"), table("a"))))).toEqual([1, 0]);
    expect(ends(closeQuireIsolatingEnds(open(table("a"), paragraph("x"))))).toEqual([0, 1]);
    const text = open(paragraph("x"), paragraph("y"));
    expect(closeQuireIsolatingEnds(text)).toBe(text);
  });

  it("keeps text copied inside one cell as text and a copy across cells as a table", () => {
    expect(ends(closeQuireCopiedIsolatingEnds(open(table("a"))))).toEqual([4, 4]);
    expect(ends(closeQuireCopiedIsolatingEnds(open(table("a", "b"))))).toEqual([0, 0]);
    expect(ends(closeQuireCopiedIsolatingEnds(open(paragraph("x"), table("a"))))).toEqual([1, 0]);
  });

  it("fills in what a closed node requires", () => {
    const cut = new Slice(Fragment.from(schema.nodes.table!.create(null, schema.nodes.row!.create(null, schema.nodes.cell!.create()))), 3, 3);
    const closed = closeQuireIsolatingEnds(cut);
    closed.content.firstChild!.check();
    expect(ends(closed)).toEqual([0, 0]);
  });
});
