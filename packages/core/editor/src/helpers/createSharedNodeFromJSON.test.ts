import { Schema } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { createSharedNodeFromJSON } from "./createSharedNodeFromJSON";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { content: "inline*", group: "block", attrs: { format: { default: null }, id: { default: null } } },
    rule: { group: "block", attrs: { kind: { default: "solid" } } },
    text: { group: "inline" }
  },
  marks: { style: { attrs: { color: { default: null } } } }
});

const styled = (text: string, color: string) => ({ type: "text", text, marks: [{ type: "style", attrs: { color } }] });
const json = {
  type: "doc",
  content: [
    { type: "paragraph", attrs: { format: { align: "center", indent: 2 } }, content: [styled("one", "red"), styled("two", "blue")] },
    { type: "paragraph", attrs: { format: { align: "center", indent: 2 } }, content: [styled("three", "red")] },
    { type: "paragraph", attrs: { format: { align: "center", indent: 2 } } },
    { type: "paragraph", attrs: { format: { align: "center", indent: 2 } } },
    { type: "rule" },
    { type: "rule" },
    { type: "paragraph", attrs: { format: { align: "left" }, id: "p7" }, content: [styled("one", "red")] }
  ]
};

describe("createSharedNodeFromJSON", () => {
  it("builds a document equal to schema.nodeFromJSON", () => {
    expect(createSharedNodeFromJSON(schema)(json).eq(schema.nodeFromJSON(json))).toBe(true);
  });

  it("shares attributes and marks between equal nodes without reusing a node object", () => {
    const doc = createSharedNodeFromJSON(schema)(json);
    const [first, second, emptyA, emptyB, ruleA, ruleB] = doc.content.content;
    expect(second!.attrs).toBe(first!.attrs);
    expect(second!.firstChild!.marks[0]).toBe(first!.firstChild!.marks[0]);
    const nodes: object[] = [];
    doc.descendants((node) => { nodes.push(node); });
    expect(new Set(nodes).size).toBe(nodes.length);
    expect(emptyA).not.toBe(emptyB);
    expect(ruleA).not.toBe(ruleB);
  });

  it("keeps schema.nodeFromJSON errors for invalid input", () => {
    const build = createSharedNodeFromJSON(schema);
    expect(() => build({ type: "missing" })).toThrow(/Unknown node type/);
    expect(() => build({ type: "text" })).toThrow(/Invalid text node/);
  });
});
