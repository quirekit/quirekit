import { describe, expect, it } from "vitest";
import { placeEditorUIContextCard } from "./position";

const boundary = { x: 0, y: 0, width: 800, height: 600 }, surface = { width: 300, height: 40 };

describe("context card placement", () => {
  it("sits under the last fragment of a target that wraps, at that fragment's left edge", () => {
    const rects = [{ x: 500, y: 100, width: 200, height: 20 }, { x: 80, y: 124, width: 60, height: 20 }];
    expect(placeEditorUIContextCard({ rects, boundary, surface })).toEqual({ left: 80, top: 150 });
  });

  it("goes above the first fragment without room below, and stays inside the boundary horizontally", () => {
    expect(placeEditorUIContextCard({ rects: [{ x: 700, y: 570, width: 50, height: 20 }], boundary, surface })).toEqual({ left: 500, top: 524 });
  });

  it("is not placed when every fragment is out of view", () => {
    expect(placeEditorUIContextCard({ rects: [{ x: 10, y: 640, width: 50, height: 20 }], boundary, surface })).toBeUndefined();
    expect(placeEditorUIContextCard({ rects: [], boundary, surface })).toBeUndefined();
  });
});
