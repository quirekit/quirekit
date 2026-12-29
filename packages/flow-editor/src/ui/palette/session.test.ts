import { expect, it } from "vitest";
import { flowShapeGroups } from "../shapes";
import { createFlowPalette, flowGroupOpen, queryFlowPalette, toggleFlowGroup } from "./session";

it("keeps browse preferences separate from temporary folds for an individual search", () => {
  const initial = createFlowPalette();
  const collapsed = flowShapeGroups.find(group => group.folded)!.label;
  const expanded = flowShapeGroups.find(group => !group.folded)!.label;
  expect(flowGroupOpen(initial,collapsed)).toBe(false);
  expect(flowGroupOpen(initial,expanded)).toBe(true);
  const browsing = toggleFlowGroup(toggleFlowGroup(initial, collapsed, true), expanded, false);
  const matches = queryFlowPalette(browsing,"a");
  expect(flowGroupOpen(matches, expanded)).toBe(true);
  const folded = toggleFlowGroup(matches, collapsed, false);
  expect(flowGroupOpen(queryFlowPalette(folded,"a"), collapsed)).toBe(false);
  expect(flowGroupOpen(queryFlowPalette(folded,"ab"), collapsed)).toBe(true);
  const restored = queryFlowPalette(folded," ");
  expect(flowGroupOpen(restored,collapsed)).toBe(true);
  expect(flowGroupOpen(restored,expanded)).toBe(false);
  expect(queryFlowPalette(restored, "")).toEqual(browsing);
});
