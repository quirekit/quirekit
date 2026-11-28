import { Schema, Transform, type Node as PMNode } from "@quirekit/pm";
import { describe, expect, it, vi } from "vitest";
import { createQuireSubtreePredicate, visitQuireMatchingDescendants } from "./subtreePredicate";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    section: { content: "block+", group: "block" },
    paragraph: { content: "inline*", group: "block" },
    text: { group: "inline" },
    marker: { group: "inline", inline: true, atom: true, attrs: { id: { default: "" } } }
  }
});

/** @param count - Paragraph count. @returns Document with one marker in the middle of a section. */
function document(count: number): PMNode {
  const paragraphs = Array.from({ length: count }, (_, index) => schema.node("paragraph", null, index === count >> 1
    ? [schema.text("before"), schema.node("marker", { id: "m" }), schema.text("after")]
    : [schema.text(`paragraph ${index}`)]));
  return schema.node("doc", null, [schema.node("paragraph", null, [schema.text("lead")]), schema.node("section", null, paragraphs)]);
}

/** @param doc - Source. @param contains - Pruning predicate. @returns Visited nodes and positions. */
function visit(doc: PMNode, contains: (node: PMNode) => boolean): { visits: number; found: [string, number, string][] } {
  let visits = 0;
  const found: [string, number, string][] = [];
  visitQuireMatchingDescendants(doc, contains, (node, position, parent) => {
    visits += 1;
    if (node.type.name === "marker") found.push([node.attrs.id as string, position, parent?.type.name ?? ""]);
  });
  return { visits, found };
}

describe("subtree predicate traversal", () => {
  it("visits the same matches as descendants while skipping unrelated subtrees", () => {
    const doc = document(1000);
    const contains = createQuireSubtreePredicate((node) => node.type.name === "marker");
    const expected: [string, number, string][] = [];
    doc.descendants((node, position, parent) => {
      if (node.type.name === "marker") expected.push([node.attrs.id as string, position, parent?.type.name ?? ""]);
    });
    const result = visit(doc, contains);
    expect(result.found).toEqual(expected);
    // The section, the marked paragraph and the marker itself.
    expect(result.visits).toBe(3);
  });

  it("evaluates only changed nodes after an edit", () => {
    const seen: PMNode[] = [];
    const contains = createQuireSubtreePredicate((node) => { seen.push(node); return node.type.name === "marker"; });
    const doc = document(1000);
    visit(doc, contains);
    seen.length = 0;
    const edited = new Transform(doc).insert(3, schema.text("x")).doc;
    const result = visit(edited, contains);
    expect(result.found).toEqual([["m", expect.any(Number), "paragraph"]]);
    // Only the edited paragraph and text nodes on visited paths are evaluated;
    // the section and its 1000 paragraphs are shared with the previous version.
    expect(seen.length).toBeLessThan(10);
  });

  it("compares the children of a wide parent with the previous version instead of looking each one up", () => {
    const contains = createQuireSubtreePredicate((node) => node.type.name === "marker");
    const doc = document(5000);
    visit(doc, contains);
    const edited = new Transform(doc).insert(doc.child(0).nodeSize + 3, schema.text("x")).doc;
    const lookups = vi.spyOn(WeakMap.prototype, "get");
    const result = visit(edited, contains);
    const count = lookups.mock.calls.length;
    lookups.mockRestore();
    expect(result.found).toEqual([["m", expect.any(Number), "paragraph"]]);
    // One edited paragraph among 5000: the others keep the result of the previous section.
    expect(count).toBeLessThan(40);
  });

  it("matches a plain traversal after random edits of wide and narrow parents", () => {
    const contains = createQuireSubtreePredicate((node) => node.type.name === "marker");
    let seed = 7;
    /** @param bound - Exclusive upper bound. @returns Deterministic pseudo-random integer. */
    const random = (bound: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % bound; };
    /** @param marked - Whether the paragraph holds a marker. @returns New paragraph. */
    const paragraph = (marked: boolean): PMNode => schema.node("paragraph", null, marked
      ? [schema.text("a"), schema.node("marker", { id: `r${seed}` })] : [schema.text("plain")]);
    let doc = schema.node("doc", null, [
      schema.node("section", null, Array.from({ length: 150 }, (_, index) => paragraph(index % 37 === 0))),
      schema.node("section", null, Array.from({ length: 90 }, () => paragraph(false))),
      schema.node("section", null, [paragraph(true), paragraph(false)])
    ]);
    for (let round = 0; round < 300; round += 1) {
      const sectionIndex = random(doc.childCount);
      const section = doc.child(sectionIndex);
      const children: PMNode[] = [];
      section.forEach((child) => children.push(child));
      const at = random(children.length);
      const action = random(5);
      // Replace, insert, delete, append at an end, or swap a run of children.
      if (action === 0) children[at] = paragraph(random(4) === 0);
      else if (action === 1) children.splice(at, 0, paragraph(random(3) === 0), paragraph(false));
      else if (action === 2 && children.length > 2) children.splice(at, 1 + random(Math.min(3, children.length - 2)));
      else if (action === 3) (random(2) === 0 ? children.unshift(paragraph(random(2) === 0)) : children.push(paragraph(random(2) === 0)));
      else children.splice(at, Math.min(5, children.length - at), paragraph(true), paragraph(false), paragraph(true));
      const sections: PMNode[] = [];
      doc.forEach((child, _offset, index) => sections.push(index === sectionIndex ? schema.node("section", null, children) : child));
      doc = schema.node("doc", null, sections);
      const expected: [string, number, string][] = [];
      doc.descendants((node, position, parent) => {
        if (node.type.name === "marker") expected.push([node.attrs.id as string, position, parent?.type.name ?? ""]);
      });
      expect(visit(doc, contains).found).toEqual(expected);
    }
  });

  it("stops at a subtree whose visit returns false", () => {
    const doc = document(10);
    const contains = createQuireSubtreePredicate((node) => node.type.name === "marker");
    let visits = 0;
    visitQuireMatchingDescendants(doc, contains, (node) => { visits += 1; return node.type.name !== "section"; });
    expect(visits).toBe(1);
  });
});
