import { expect, it } from "vitest";
import { replaceMountedSelectionOverlayCommands } from "../selection-overlay";
import { replaceMountedDrawingPreviewCommands } from "./replace";

/** @param id - Stable command identity. @returns A page-local paint command. */
function fill(id: string) {
  return { id, kind: "fill-rect", fillStyle: "#000", rect: { x: 0, y: 0, width: 2, height: 4 } } as const;
}

it("inserts missing selection and preview families on opposite sides of retained labels", () => {
  const label = fill("label");
  const overlay = fill("selection-range-1");
  const preview = fill("preview");
  expect(replaceMountedSelectionOverlayCommands([label], [overlay])).toEqual([overlay, label]);
  expect(replaceMountedDrawingPreviewCommands([label], [preview], new Set())).toEqual([label, preview]);
});

it("replaces disjoint members at the first slot while retaining unrelated command order", () => {
  const before = fill("before"), between = fill("between"), after = fill("after"), preview = fill("preview");
  const original = Object.freeze([before, fill("old-1"), between, fill("old-2"), after]);
  const ids = new Set(["old-1", "old-2"]);
  expect(replaceMountedDrawingPreviewCommands(original, [preview], ids)).toEqual([before, preview, between, after]);
  expect(replaceMountedSelectionOverlayCommands(original, [], ids)).toEqual([before, between, after]);
});
