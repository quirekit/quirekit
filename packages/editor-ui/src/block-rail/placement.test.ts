import { describe, expect, it } from "vitest";
import { placeEditorUIBlockRail } from "./index";

describe("block rail placement", () => {
  const block = { x: 120, y: 300, width: 400, height: 90 };

  it("centres the handle on a text block's first line and keeps the rail a fixed gap left of the content", () => {
    expect(placeEditorUIBlockRail({ block, firstLine: { y: 300, height: 30 }, contentLeft: 100, kind: "text" }))
      .toEqual({ right: 92, top: 302, centerY: 315 });
    // A first line shorter than the rail still shares its centre.
    expect(placeEditorUIBlockRail({ block, firstLine: { y: 300, height: 18 }, contentLeft: 100, kind: "text" }).centerY).toBe(309);
  });

  it("aligns objects and text pieces without their first line with the block top", () => {
    expect(placeEditorUIBlockRail({ block, contentLeft: 100, kind: "object" })).toEqual({ right: 92, top: 300, centerY: 313 });
    expect(placeEditorUIBlockRail({ block, firstLine: null, contentLeft: 100, kind: "text" }).top).toBe(300);
    // An object ignores a line box.
    expect(placeEditorUIBlockRail({ block, firstLine: { y: 340, height: 20 }, contentLeft: 100, kind: "object" }).top).toBe(300);
  });

  it("takes the host's rail height, gap and object offset", () => {
    expect(placeEditorUIBlockRail({ block, firstLine: { y: 300, height: 30 }, contentLeft: 100, kind: "text", railHeight: 24, inset: 6 }))
      .toEqual({ right: 94, top: 303, centerY: 315 });
    expect(placeEditorUIBlockRail({ block, contentLeft: -20, kind: "object", objectOffset: 4 })).toEqual({ right: -28, top: 304, centerY: 317 });
  });
});
