import { it, expect } from "vitest";
import { createQuireColumnWidthExclusions } from "@quirekit/layout/pagination";
import { resolveQuireBlockFlowRowSlots } from "./slots";

it("preserves the last wide row when a distant page's narrow column starts at its bottom", () => {
  const line = 29.889600000000005, width = 356;
  const box = { x: 120, y: 29862.259466666666, width, height: 8 * line };
  const exclusions = createQuireColumnWidthExclusions([
    { y: box.y + 3 * line, height: 3 * line, deficit: 196 }
  ], box).map(item => ({ ...item, objectId: "", sourceAnchorId: "" }));
  expect([2, 3, 5, 6].map(i => resolveQuireBlockFlowRowSlots(width, line, i, exclusions)[0]?.width))
    .toEqual([356, 160, 160, 356]);
});
