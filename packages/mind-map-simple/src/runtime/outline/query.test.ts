import { describe, expect, it } from "vitest";
import type { SimpleTree } from "../../vendor/types";
import { readSimpleOutline } from "./query";
import { toSimpleTree } from "../../codec/mapping";
import { readMindMapDocument } from "@quirekit/mind-map";
it("indexes hidden text and independent roots without exposing the private carrier", () => {
  const tree = toSimpleTree(readMindMapDocument({ version: 2, revision: 0, layout: "mind-map",
    root: { id: "r", text: "root", collapsed: false, children: [{ id: "a", text: "branch", collapsed: true,
      children: [{ id: "b", text: "隐藏", collapsed: false, children: [] }] }] },
    floatingTopics: [{ root: { id: "f", text: "独立", collapsed: false, children: [] }, position: { x: 10, y: 20 }, side: "left" }] }));
  const outline = readSimpleOutline(tree);
  expect(outline.map(node => [node.id, node.parentId, node.depth, node.hidden, node.free])).toEqual([
    ["r", null, 0, false, false], ["a", "r", 1, false, false], ["b", "a", 2, true, false], ["f", null, 0, false, true],
  ]);
  tree.children[0]!.children[0]!.data.text = "changed";
  expect(outline[2]?.text).toBe("隐藏");
  expect(Object.isFrozen(outline[2])).toBe(true);
});

/** @param uid - Identity. @param children - Child topics. @param extra - Additional data. @returns Retained topic. */
const topic = (uid: string, children: SimpleTree[] = [], extra: Record<string, unknown> = {}) =>
  ({ data: { uid, text: uid, expand: true, ...extra }, children }) as unknown as SimpleTree;

describe("outline order", () => {
  it("lists balanced-layout branches right side first, as they are drawn", () => {
    const tree = topic("root", [topic("a"), topic("b"), topic("c"), topic("d")], { _quirekitLayout: "mind-map" });
    const drawn: Record<string, "left" | "right"> = { a: "right", b: "left", c: "right", d: "left" };
    const entries = readSimpleOutline(tree, id => drawn[id]);
    expect(entries.map(entry => entry.id)).toEqual(["root", "a", "c", "b", "d"]);
    expect(entries.find(entry => entry.id === "b")?.side).toBe("left");
  });

  it("keeps document order in one-sided layouts", () => {
    const tree = topic("root", [topic("a"), topic("b"), topic("c")], { _quirekitLayout: "logical-right" });
    expect(readSimpleOutline(tree).map(entry => entry.id)).toEqual(["root", "a", "b", "c"]);
  });
});
