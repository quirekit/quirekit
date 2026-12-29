import { expect, it } from "vitest";
import { mdFloatingGap, mdFloatingMargin } from "../../workspace/selection/placement";
import { mdCaretPopupMinHeight, placeMdCaretPopup, type MdCaretAnchor } from "./caret-placement";

const size = { width: 256, height: 360 };
/** @param patch - Fields that differ from a caret line in the middle of an 800px wide, 1000px tall visible layer. @returns Anchor fixture. */
function anchor(patch: Partial<MdCaretAnchor> = {}): MdCaretAnchor {
  return { left: 100, top: 300, bottom: 324, layerWidth: 800, clearTop: 0, clearBottom: 1000, ...patch };
}

it("opens below the caret line, aligned with its start", () => {
  expect(placeMdCaretPopup(anchor(), size)).toEqual({ left: 100, edge: 324 + mdFloatingGap, side: "bottom", maxHeight: 1000 - mdFloatingMargin - 324 - mdFloatingGap });
});

it("flips above the line when the space below is too short and the space above is larger", () => {
  const placed = placeMdCaretPopup(anchor({ top: 700, bottom: 724 }), size);
  expect(placed).toEqual({ left: 100, edge: 700 - mdFloatingGap, side: "top", maxHeight: 700 - mdFloatingGap - mdFloatingMargin });
});

it("counts sticky chrome as covered space above", () => {
  const placed = placeMdCaretPopup(anchor({ top: 700, bottom: 724, clearTop: 500 }), size);
  expect(placed.side).toBe("bottom");
});

it("keeps the menu inside the layer at either edge", () => {
  expect(placeMdCaretPopup(anchor({ left: 2 }), size).left).toBe(mdFloatingMargin);
  expect(placeMdCaretPopup(anchor({ left: 700 }), size).left).toBe(800 - 256 - mdFloatingMargin);
  expect(placeMdCaretPopup(anchor({ left: 100, layerWidth: 200 }), size).left).toBe(mdFloatingMargin);
});

it("stays on the roomier side and limits the height when neither side fits", () => {
  const below = placeMdCaretPopup(anchor({ top: 200, bottom: 224, clearBottom: 500 }), size);
  expect(below).toMatchObject({ side: "bottom", edge: 224 + mdFloatingGap, maxHeight: 500 - mdFloatingMargin - 224 - mdFloatingGap });
  const above = placeMdCaretPopup(anchor({ top: 300, bottom: 324, clearBottom: 500 }), size);
  expect(above).toMatchObject({ side: "top", edge: 300 - mdFloatingGap, maxHeight: 300 - mdFloatingGap - mdFloatingMargin });
});

it("keeps a usable height in a very short scrollport", () => {
  expect(placeMdCaretPopup(anchor({ top: 40, bottom: 64, clearBottom: 120 }), size).maxHeight).toBe(mdCaretPopupMinHeight);
});

it("keeps its side once the height limit has shrunk it to the available space", () => {
  const first = placeMdCaretPopup(anchor({ top: 300, bottom: 324, clearBottom: 500 }), size);
  expect(placeMdCaretPopup(anchor({ top: 300, bottom: 324, clearBottom: 500 }), { width: 256, height: first.maxHeight })).toEqual(first);
});
