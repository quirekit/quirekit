import { expect, it } from "vitest";
import { projectCanvasZoomTools, projectHistoryTools, textTools, textToolLabels } from "./index";

it("keeps history shortcuts and the owning document's availability", () => {
  const labels = { undo: "撤销", redo: "重做", undoHint: "A", redoHint: "B" };
  const history = { canUndo: true, canRedo: false };
  expect(projectHistoryTools(history, false, labels)).toEqual([
    { value: "undo", icon: "undo", label: "撤销", disabled: false, tooltip: "A" },
    { value: "redo", icon: "redo", label: "重做", disabled: true, tooltip: "B" }
  ]);
  expect(projectHistoryTools(history, true, labels).every(item => item.disabled)).toBe(true);
});

it("uses the same zoom boundaries in both graph editors", () => {
  const labels = { zoomIn: "In", zoomOut: "Out", zoomReset: "Reset" };
  expect(projectCanvasZoomTools(0.1, false, labels).map(item => item.disabled)).toEqual([true, false, false]);
  expect(projectCanvasZoomTools(3, false, labels).map(item => item.disabled)).toEqual([false, false, true]);
  expect(projectCanvasZoomTools(0.745, true, labels)[1]).toMatchObject({ text: "75%", disabled: true });
});

it("omits unknown percentages and respects paginated view limits", () => {
  const labels = { zoomIn: "In", zoomOut: "Out", zoomReset: "Reset" };
  expect(projectCanvasZoomTools(null, false, labels).map(tool => tool.value)).toEqual(["zoom-out", "zoom-in"]);
  expect(projectCanvasZoomTools(4, false, labels, { min: 0.25, max: 4 }).at(-1)?.disabled).toBe(true);
});

it("keeps the Classic mark order, installed command names and translations together", () => {
  expect(textTools.map(tool => tool.command)).toEqual([
    "toggleBold", "toggleItalic", "toggleUnderline", "toggleStrike", "toggleSuperscript", "toggleSubscript"
  ]);
  expect(textTools.map(({value}) => textToolLabels[value][0])).toEqual(["加粗", "斜体", "下划线", "删除线", "上标", "下标"]);
  expect(textTools.every((tool, index) => !index || tool.order > textTools[index - 1]!.order)).toBe(true);
});
