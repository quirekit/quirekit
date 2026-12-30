import { describe, expect, it } from "vitest";
import { createWhiteboardDocument } from "../document";
import { whiteboardDiagramItems } from "./read";
import { editWhiteboardScene as edit } from "./prepare";
import type { WhiteboardScene } from "../types";
import type { DiagramElement, WhiteboardDiagramPatch } from "./types";

const empty = createWhiteboardDocument("flow").scene;
const nodes = [
  { id: "a", label: "准备" },
  { id: "b", label: "审阅", width: 240 },
  { id: "c", label: "试用", noteStyle: "tape" as const },
  { id: "d", label: "发布", shape: "ellipse" as const }
];
const edges = [
  { id: "ab", from: "a", to: "b" },
  { id: "ac", from: "a", to: "c" },
  { id: "bd", from: "b", to: "d" },
  { id: "cd", from: "c", to: "d" }
];
const ids = nodes.map((node) => node.id);
const layout = { direction: "right" as const, ids };

/** @param scene - Edited page. @param id - Native ID. @returns Matching object. */
function item(scene: WhiteboardScene, id: string): DiagramElement {
  return scene.elements.find((e) => e.id === id) as DiagramElement;
}

describe("bounded whiteboard layout", () => {
  it("lays out a branch and join from final bindings, reflows without touching other content", () => {
    const ink = {
      id: "ink",
      type: "freedraw",
      x: 0,
      y: 0,
      width: 120,
      height: 50,
      points: [
        [0, 0],
        [120, 50]
      ]
    };
    const first = edit({ ...empty, elements: [ink] }, { nodes, edges, layout: { direction: "right" } });
    const a = item(first, "a"),
      b = item(first, "b"),
      c = item(first, "c"),
      d = item(first, "d");
    expect(a.y).toBeGreaterThan(50);
    expect(a.x + a.width).toBeLessThan(b.x);
    expect(b.x + b.width / 2).toBe(c.x + c.width / 2);
    expect(b.y + b.height).toBeLessThan(c.y);
    expect(b.x + b.width).toBeLessThan(d.x);
    expect(item(first, "c:tape").y).toBeCloseTo(c.y - 10);
    expect(item(first, "c:label").x).toBeCloseTo(c.x + (c.width - 40) / 2);
    expect(edit(first, { layout })).toEqual(first);
    const next = edit(first, { layout: { direction: "down", ids } });
    expect(item(next, "b").y).toBeGreaterThan(Number(item(next, "a").y));
    expect(item(next, "b").x).toBeLessThan(Number(item(next, "c").x));
    expect(item(next, "ab").points).not.toEqual(item(first, "ab").points);
    expect(item(next, "ink")).toEqual(ink);
    expect(edit(next, { layout: { direction: "down", ids } })).toEqual(next);
  });
  it("keeps arrow direction on cycles, routes long edges and fits new labels", () => {
    const graph = edit(empty, {
      nodes: [...nodes, { id: "long", label: "可继续编辑的很长的中文标签和 ABC" }],
      edges: [...edges, { id: "back", from: "d", to: "a", label: "返工" }, { id: "skip", from: "a", to: "d" }],
      layout: { direction: "right", x: -100, y: 30 }
    });
    expect(Math.min(...[...ids, "long"].map((id) => item(graph, id).x))).toBe(-100);
    expect(item(graph, "long").width).toBeGreaterThan(Number(item(graph, "long:label").width));
    for (const id of ["back", "skip"]) expect((item(graph, id).points as readonly unknown[]).length).toBeGreaterThan(2);
    expect(item(graph, "back").endBinding).toMatchObject({ elementId: "a" });
    expect(item(graph, "back:label").y).toBeGreaterThan(Number(item(graph, "c").y));
    expect(item(edit(graph, { remove: ["d"] }), "a").id).toBe("a");
  });
  it("keeps the center of an existing return label when only its text changes", () => {
    const back = { id: "back", from: "d", to: "a", label: "退回" };
    const scene = edit(empty, { nodes, edges: [...edges, back], layout });
    const next = edit(scene, { edges: [{ ...back, label: "重新提交" }] });
    const a = item(scene, "back:label"),
      b = item(next, "back:label");
    expect(b.text).toBe("重新提交");
    expect(b.x + b.width / 2).toBeCloseTo(a.x + a.width / 2);
    expect(b.y + b.height / 2).toBeCloseTo(a.y + a.height / 2);
    expect(item(next, "back").points).toEqual(item(scene, "back").points);
  });
  it("exposes the visible graph without tapes, links or private metadata", () => {
    const graph = edit(empty, { nodes, edges, layout });
    const page = {
      ...graph,
      elements: graph.elements.map((e) => (e.id === "c:tape" ? { ...e, locked: true, link: "https://private.invalid/" } : e))
    };
    const entries = whiteboardDiagramItems(page);
    expect(entries.map((e) => e.id)).toEqual([...ids, ...edges.map((e) => e.id)]);
    expect(entries[2]).toMatchObject({ id: "c", label: "试用", properties: { kind: "note", noteStyle: "tape", locked: true } });
    expect(entries[4]?.properties).toMatchObject({ from: "a", to: "b" });
    expect(JSON.stringify(entries)).not.toContain("private");
  });
  it("rejects unsafe scopes and locked dependents atomically", () => {
    const original = edit(empty, { nodes, edges });
    const before = JSON.stringify(original);
    for (const invalid of [
      { direction: "up", ids },
      { direction: "down", ids: [] },
      { ...layout, ids: ["a", "a"] },
      { ...layout, ids: ["a:label"] },
      { ...layout, ids: ["absent"] },
      { ...layout, ids: ["ab"] },
      { ...layout, ids: Array(101).fill("a") }
    ])
      expect(() => edit(original, { layout: invalid } as WhiteboardDiagramPatch)).toThrow();
    expect(() => edit(original, { nodes: [{ id: "a", x: 0 }], layout })).toThrow();
    for (const locked of ["b", "b:label", "c:tape", "ab"]) {
      const scene = { ...original, elements: original.elements.map((e) => (e.id === locked ? { ...e, locked: true } : e)) };
      expect(() => edit(scene, { layout })).toThrow();
    }
    expect(JSON.stringify(original)).toBe(before);
  });
});
