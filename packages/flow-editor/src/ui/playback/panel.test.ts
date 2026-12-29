import { expect, it } from "vitest";
import { appendFlowCapture, applyFlowCapture, flowPlaybackDraft } from "./draft";
import { flowPlaybackPage, flowPlaybackStepMenu, moveFlowPlaybackStep } from "./panel";

const step = { id: "intro", title: "Example", duration: 1200, changes: [{ id: "node", state: "invalid" as const }] };

it("only changes captured edges for a connection effect and retains queued status changes", () => {
  const draft = { ...flowPlaybackDraft(step), targets: ["node", "edge"], edges: ["edge"], effect: "flow-dash" as const, stateEdited: true, state: "running" as const };
  const final = applyFlowCapture(draft);
  expect(final.changes).toEqual([{ id: "edge", state: "running" }]);
  const queued = appendFlowCapture(draft);
  expect(queued.targets).toEqual([]);
  expect(applyFlowCapture(queued).changes).toEqual([...step.changes, ...final.changes]);
  expect(queued.queued?.map(item => item.id)).toEqual(["edge"]);
  expect(draft.targets).toHaveLength(2);
});

it("paginates detached plans, localizes actions and refuses stale or out-of-range moves", () => {
  const trace = { title: "Plan", steps: Array.from({ length: 41 }, (_, index) => ({ ...step, id: String(index) })) };
  const { rows, page, count } = flowPlaybackPage(trace, 50);
  expect({ page, count }).toEqual({ page: 1, count: 2 });
  expect(rows).toEqual([{ index: 40, step: trace.steps[40] }]);
  const last = trace.steps[40]!;
  expect(flowPlaybackStepMenu(trace, last, "en").at(-1)).toMatchObject({ label: "Remove step", icon: "trash" });
  expect(moveFlowPlaybackStep(trace, last, "down")).toBeUndefined();
  expect(moveFlowPlaybackStep(trace, { ...last }, "remove")).toBeUndefined();
  expect(moveFlowPlaybackStep(trace, last, "up")?.steps[39]).toBe(last);
  expect(moveFlowPlaybackStep(trace, last, "remove")?.steps).toHaveLength(40);
  expect(trace.steps).toHaveLength(41);
});
