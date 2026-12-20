import { Mapping, StepMap } from "@quirekit/pm";
import type { QuireLayoutSnapshot } from "@quirekit/view-engine";
import { describe, expect, it } from "vitest";
import { canonicalPointerHit } from "./canonical-hit";

describe("selection ownership during a preview", () => {
  const rect = { x: 10, y: 20, width: 40, height: 30 };
  const region = { kind: "body", rootId: { value: "root" }, regionId: { value: "body" } } as const;
  const capabilities = {
    editable: true, selectable: true, focusable: true, copyable: true, commandable: true, accessible: true
  };
  const source = { sourceId: "embedded", range: { from: 12, to: 13 } };
  const pointer = {
    geometrySnapshot: {} as QuireLayoutSnapshot,
    hitTestResult: {
      kind: "position", position: { pos: 12, bias: -1 }, inside: 12, rect,
      interactionHit: { kind: "node", nodeId: "embedded", region, source, capabilities, pos: 12 },
      tableCell: { tableId: "table", tablePos: 2, originCellPos: 7, semanticCellId: "second", range: { from: 9, to: 14 }, rect }
    },
    interactionTarget: null
  } as const;

  it("maps node and relative cell positions through both frame steps without moving the hit", () => {
    // An overlay inserts before the table, then preedit replaces text in the first cell.
    const mapping = new Mapping([new StepMap([1, 0, 1]), new StepMap([5, 4, 1])]);
    const result = canonicalPointerHit(pointer, mapping);
    expect(result.hitTestResult).toMatchObject({
      position: { pos: 14, bias: -1 }, inside: 14, rect,
      tableCell: { tablePos: 1, originCellPos: 10, range: { from: 11, to: 16 }, rect }
    });
    expect(result.interactionTarget).toMatchObject({
      source: { range: { from: 14, to: 15 } }, interactionHit: { pos: 14 }
    });
    expect(source.range).toEqual({ from: 12, to: 13 });
    expect(result.geometrySnapshot).toBe(pointer.geometrySnapshot);
  });

  it("keeps ordinary hits and misses unchanged", () => {
    expect(canonicalPointerHit(pointer, undefined)).toBe(pointer);
    const miss = { ...pointer, hitTestResult: { kind: "miss" as const } };
    expect(canonicalPointerHit(miss, new Mapping([new StepMap([5, 4, 1])]))).toBe(miss);
  });
});
