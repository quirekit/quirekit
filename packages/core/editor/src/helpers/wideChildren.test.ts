import { Schema, type Node as PMNode } from "@quirekit/pm";
import { describe, expect, it, vi } from "vitest";
import { findQuireNodeAt, readQuireTextBetween, visitQuireNodesBetween } from "./wideChildren";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    section: { content: "block+", group: "block" },
    paragraph: { content: "inline*", group: "block" },
    rule: { group: "block", atom: true, leafText: () => "---" },
    text: { group: "inline" },
    marker: { group: "inline", inline: true, atom: true }
  }
});

/** @param text - Paragraph text. @param marked - Whether an inline atom follows the text. @returns Paragraph. */
function paragraph(text: string, marked = false): PMNode {
  const content = text.length > 0 ? [schema.text(text)] : [];
  return schema.node("paragraph", null, marked ? [...content, schema.node("marker")] : content);
}

/** @returns Document with a wide section, a narrow section and a wide run of top-level blocks. */
function document(): PMNode {
  return schema.node("doc", null, [
    schema.node("section", null, Array.from({ length: 300 }, (_, index) => index % 41 === 7 ? schema.node("rule") : paragraph(index % 13 === 0 ? "" : `wide ${index}`, index % 17 === 0))),
    schema.node("section", null, [paragraph("narrow a"), schema.node("rule"), paragraph("narrow b", true)]),
    ...Array.from({ length: 120 }, (_, index) => paragraph(`top ${index}`))
  ]);
}

describe("wide parent lookups", () => {
  const doc = document();
  const size = doc.content.size;
  let seed = 11;
  /** @param bound - Exclusive upper bound. @returns Deterministic pseudo-random integer. */
  const random = (bound: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % bound; };

  it("finds the same node as nodeAt at every position", () => {
    for (let position = 0; position <= size; position += 1) {
      expect(findQuireNodeAt(doc, position)).toBe(doc.nodeAt(position));
    }
    expect(() => findQuireNodeAt(doc, size + 1)).toThrow(RangeError);
    expect(() => findQuireNodeAt(doc, -1)).toThrow(RangeError);
  });

  it("visits the same nodes as nodesBetween, including skipped subtrees", () => {
    for (let round = 0; round < 400; round += 1) {
      const from = random(size + 1);
      const to = from + random(Math.min(400, size - from) + 1);
      const skip = random(3) === 0;
      const expected: unknown[] = [];
      const actual: unknown[] = [];
      doc.nodesBetween(from, to, (node, position, parent, index) => { expected.push([node, position, parent, index]); return !(skip && node.type.name === "section"); });
      visitQuireNodesBetween(doc, from, to, (node, position, parent, index) => { actual.push([node, position, parent, index]); return !(skip && node.type.name === "section"); });
      expect(actual).toEqual(expected);
    }
  });

  it("reads the same text as textBetween for random ranges", () => {
    for (let round = 0; round < 600; round += 1) {
      const from = random(size + 1);
      const to = from + random(Math.min(300, size - from) + 1);
      expect(readQuireTextBetween(doc, from, to, "\n", "\n")).toBe(doc.textBetween(from, to, "\n", "\n"));
      expect(readQuireTextBetween(doc, from, to, "|")).toBe(doc.textBetween(from, to, "|"));
      expect(readQuireTextBetween(doc, from, to)).toBe(doc.textBetween(from, to));
    }
  });

  it("does not walk the children before a range near the end of a wide parent", () => {
    const wide = doc.child(0);
    const sizes = [...Array(wide.childCount).keys()].map(index => vi.spyOn(wide.child(index), "nodeSize", "get"));
    const end = wide.nodeSize - 1;
    // The offset index reads every size once; later lookups only touch the children in range.
    readQuireTextBetween(doc, end - 8, end, "\n", "\n");
    const expected = doc.textBetween(end - 8, end, "\n", "\n");
    sizes.forEach(size => size.mockClear());
    expect(readQuireTextBetween(doc, end - 8, end, "\n", "\n")).toBe(expected);
    expect(findQuireNodeAt(doc, end - 8)).not.toBeNull();
    expect(sizes.reduce((sum, size) => sum + size.mock.calls.length, 0)).toBeLessThan(12);
  });
});
