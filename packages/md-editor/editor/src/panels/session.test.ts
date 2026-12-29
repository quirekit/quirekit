import type { MsfeEditor } from "@quirekit/msfe-core";
import { expect, it, vi } from "vitest";
import { mdPanelActions, mdPanelButtons } from "./session";

it("keeps AI first without mutating the declared panel order or changing the default panel", () => {
  const panels = Object.freeze([{ id: "draft" }, { id: "nav" }, { id: "quirekit.ai" }, { id: "notes" }]);
  expect(mdPanelButtons(panels).map(panel => panel.id)).toEqual(["quirekit.ai", "draft", "nav", "notes"]);
  expect(panels[0]?.id).toBe("draft");
  expect(mdPanelButtons(undefined)).toEqual([]);
});

it("limits a retained panel to its declared layouts, live document and valid source targets", () => {
  const scope = { disposed: false };
  const editor = { documentScope: scope, state: { doc: { length: 6 } }, setSelection: vi.fn(), scrollTo: vi.fn() };
  const close = vi.fn(), layout = vi.fn();
  let active = true;
  const actions = mdPanelActions(editor as unknown as MsfeEditor, { layouts: ["page"] }, () => active, close, layout);
  actions.setLayout("wide");
  actions.setLayout("page");
  actions.setLayout("side");
  expect(layout.mock.calls).toEqual([["page"], ["side"]]);
  for (const [from, to] of [[-1, 3], [1.4, 2], [0, 7], [4, Number.NaN]] as const) actions.reveal({ from, to });
  expect(editor.setSelection).not.toHaveBeenCalled();
  actions.reveal({ from: 5, to: 2 });
  expect(editor.scrollTo).toHaveBeenLastCalledWith(5);
  expect(editor.setSelection.mock.calls[0]?.[0].main).toMatchObject({ anchor: 5, head: 2 });
  const stale = () => {
    actions.close();
    actions.setLayout("page");
    actions.reveal({ from: 1, to: 2 });
  };
  active = false;
  stale();
  active = true;
  editor.documentScope = { disposed: false };
  stale();
  editor.documentScope = scope;
  scope.disposed = true;
  stale();
  expect(editor.setSelection).toHaveBeenCalledTimes(1);
  expect(editor.scrollTo).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  expect(layout).toHaveBeenCalledTimes(2);
});
