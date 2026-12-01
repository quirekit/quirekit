import { describe, expect, it } from "vitest";
import { mindMapHandleCenter, mindMapHandleSides } from "./placement";

describe("quick-add handle placement", () => {
  it("adds subtopics on the growth side and siblings below in tree layouts", () => {
    expect(mindMapHandleSides("logicalStructure", undefined, false)).toEqual({ child: "right", sibling: "bottom" });
    expect(mindMapHandleSides("logicalStructureLeft", undefined, false)).toEqual({ child: "left", sibling: "bottom" });
    expect(mindMapHandleSides("mindMap", "left", false)).toEqual({ child: "left", sibling: "bottom" });
  });
  it("adds subtopics below and siblings to the right in vertical layouts", () => {
    expect(mindMapHandleSides("organizationStructure", undefined, false)).toEqual({ child: "bottom", sibling: "right" });
  });
  it("offers no sibling handle on a root topic", () => {
    expect(mindMapHandleSides("mindMap", undefined, true)).toEqual({ child: "right" });
  });
  it("centers each handle just outside the topic edge", () => {
    const box = { left: 100, top: 50, width: 80, height: 30 };
    expect(mindMapHandleCenter(box, "right")).toEqual({ x: 196, y: 65 });
    expect(mindMapHandleCenter(box, "left")).toEqual({ x: 84, y: 65 });
    expect(mindMapHandleCenter(box, "bottom")).toEqual({ x: 140, y: 92 });
  });
});
