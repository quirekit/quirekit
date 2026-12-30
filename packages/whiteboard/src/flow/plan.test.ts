import { describe, expect, it } from "vitest";
import { createWhiteboardDocument, editWhiteboardScene, planWhiteboardFlow, whiteboardDiagramItems } from "../index";

const blank = createWhiteboardDocument("approval").scene;
const previous = [{ key: "a", label: "申请", next: ["b"] }, { key: "b", label: "复核" }];
const rows = [previous[0]!, { key: "b", label: "法务复核" }];

describe("managed flow", () => {
  it("compares by key and preserves manual positions, colours and unrelated notes", () => {
    const initial = editWhiteboardScene(blank, planWhiteboardFlow(blank, { rows: previous, direction: "down" })!);
    const scene = editWhiteboardScene(initial, { nodes: [{ id: "flow:n:b", x: 400, fill: "#ff00aa" }, { id: "mine", noteStyle: "tape" }] });
    const patch = planWhiteboardFlow(scene, { previous, rows: [...rows].reverse() });
    expect(patch).toEqual({ nodes: [{ id: "flow:n:b", label: "法务复核" }] });
    const updated = editWhiteboardScene(scene, patch!);
    expect(whiteboardDiagramItems(updated)).toContainEqual(expect.objectContaining({ id: "flow:n:b", properties: expect.objectContaining({ x: 400, fill: "#ff00aa" }) }));
    expect(planWhiteboardFlow(updated, { previous: rows, rows })).toBeNull();
    expect(planWhiteboardFlow(updated, { previous, rows })).toBeNull();
    expect(whiteboardDiagramItems(updated)).toHaveLength(4);
  });
  it("guards collisions, concurrent edits and unrelated incident arrows", () => {
    const scene = editWhiteboardScene(blank, planWhiteboardFlow(blank, { rows: previous })!);
    expect(() => planWhiteboardFlow(scene, { rows })).toThrow();
    const changed = editWhiteboardScene(scene, { nodes: [{ id: "flow:n:b", label: "人工" }] });
    expect(() => planWhiteboardFlow(changed, { rows, previous })).toThrow(/flow:n:b/);
    const extra = editWhiteboardScene(scene, { nodes: [{ id: "mine" }], edges: [{ id: "manual", from: "mine", to: "flow:n:b" }] });
    const one = [{ key: "a", label: "申请" }];
    expect(() => planWhiteboardFlow(extra, { rows: one, previous })).toThrow(/manual/);
    expect(whiteboardDiagramItems(editWhiteboardScene(scene, planWhiteboardFlow(scene, { rows: one, previous })!))).toHaveLength(1);
  });
  it("rejects malformed inputs before any mutation", () => {
    for (const invalid of [[], [rows[0]], [...rows, rows[0]], [{ key: "a", label: "申请", next: ["a"] }], [{ ...rows[0], next: ["b", "b"] }, rows[1]]])
      expect(() => planWhiteboardFlow(blank, { rows: invalid as typeof rows })).toThrow();
  });
});
