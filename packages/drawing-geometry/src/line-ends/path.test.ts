import { expect, test } from "vitest";
import { resolveDrawingLinePath } from "./path";

test("keeps end markers on a collapsed axis after reversing a routed connector", () => {
  const path = resolveDrawingLinePath("bentConnector3", 120, 0, {
    flipHorizontal: true, strokeWidth: 2,
    headEnd: { type: "arrow", width: "med", length: "med" },
    tailEnd: { type: "arrow", width: "lg", length: "med" }
  });
  expect(path.segments).toEqual([
    { kind: "move-to", point: { x: 119, y: 0 } },
    { kind: "line-to", point: { x: 60, y: 0 } },
    { kind: "line-to", point: { x: 1, y: 0 } }
  ]);
  expect(path.markers.map(marker => marker.end)).toEqual(["head", "tail"]);
  expect(path.markers[0]?.segments).toContainEqual({ kind: "line-to", point: { x: 119, y: 0 } });
  expect(path.markers[1]?.segments).toContainEqual({ kind: "line-to", point: { x: 1, y: 0 } });
  expect(path.markers[0]?.bounds.x).toBeGreaterThan(100);
  expect(path.markers[1]?.bounds.x).toBeLessThan(0);
  expect(path.bounds.y).toBeLessThan(-2);
  expect(path.bounds.height).toBeGreaterThan(4);
});
