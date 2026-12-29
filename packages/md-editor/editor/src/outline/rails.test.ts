import { expect, it } from "vitest";
import { outlinePresentation, railStyle } from "./rails";

it("reserves rail widths on the outline's side and after the document for comments", () => {
  const base = { blockControls: true, comments: false, toolbarHeight: 40 } as const;
  expect(railStyle({ ...base, outline: "none", outlinePosition: "end" })).toBeUndefined();
  expect(railStyle({ ...base, outline: "side", outlinePosition: "end", comments: true })).toMatchObject({
    "--md-editor-rail-start": "88px", "--md-editor-rail-end": `${24 + 304 + 264}px`, "--md-editor-comment-reserve": "304px", "--md-editor-outline-width": "240px" });
  expect(railStyle({ ...base, outline: "side", outlinePosition: "start" })).toMatchObject({ "--md-editor-rail-start": `${88 + 264}px`, "--md-editor-rail-end": "24px" });
  expect(railStyle({ ...base, outline: "toggle", outlinePosition: "end", blockControls: false })).toMatchObject({
    "--md-editor-rail-start": "24px", "--md-editor-rail-end": `${24 + 64}px`, "--md-editor-outline-width": "40px" });
});

it("keeps the preferred side while the outline switches between pinned, collapsed and popup views", () => {
  expect(outlinePresentation(1200, false, true, false, "end")).toMatchObject({ mode:"side", placement:"bottom-end", closeIcon:"panelRightClose" });
  expect(outlinePresentation(1200, true, true, false, "end")).toMatchObject({ mode:"toggle", pinnable:false });
  expect(outlinePresentation(1200, false, true, true, "end")).toMatchObject({ mode:"toggle", pinnable:true });
  expect(outlinePresentation(800, false, true, false)).toMatchObject({ mode:"toggle", placement:"bottom-start", closeIcon:"panelLeftClose" });
  expect(outlinePresentation(1200, false, false, false).mode).toBe("none");
});
