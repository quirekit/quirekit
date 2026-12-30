import { mindEditorSelectionPosition } from "./selection/position";
import { expect, it } from "vitest";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindEditorToolbar } from "./toolbar";
import { quireIconRegistry, type QuireKitMenuEntry, type QuireKitToolbarEntry } from "@quirekit/ui";
import { emptyMindMapStructureState, mindEditorContextItems } from "./structure";
const state: MindMapEditorState = { rootText: "中心主题", selectedId: "root", selectedIsRoot: true, selectedCount: 1, selectionVersion: 0, composing: false,
  layout: "mind-map", busy: false, structure: emptyMindMapStructureState,
  readOnly: false, canUndo: false, canRedo: false, scale: 1, x: 0, y: 0 };
/** @param entries - Toolbar or menu data. @returns Every reachable control. */
function flatten(entries: readonly (QuireKitToolbarEntry | QuireKitMenuEntry)[]): (QuireKitToolbarEntry | QuireKitMenuEntry)[] {
  return entries.flatMap(entry => [entry, ...flatten(entry.children ?? []), ...flatten("items" in entry ? entry.items ?? [] : [])]);
}
/** @param value - Stable intent. @param current - Small state projection. @returns Reachable command. */
function command(value: string, current = state) { return flatten(mindEditorToolbar(current, true)).find(item => item.value === value); }

it("keeps all admitted tasks reachable from the toolbar or the context menu with registered glyphs", () => {
  const selected = { ...state, selectedIsRoot: false };
  const items = [...flatten(mindEditorToolbar(selected, true)), ...flatten(mindEditorContextItems(selected, true))];
  expect(items.filter(item => item.icon && !quireIconRegistry.has(item.icon))).toEqual([]);
  for (const value of ["add-child", "add-sibling", "add-free", "add-parent", "edit-text", "remove", "indent", "outdent",
    "move-up", "move-down", "expand-selected", "collapse-selected", "expand-all", "collapse-all", "find", "format",
    "detail:image", "detail:link", "detail:note", "detail:marker", "detail:labels", "details", "annotation:relation", "annotation:summary", "annotation:boundary",
    "annotations", "templates", "import", "pointer:marquee", "export-qmind", "export-png", "export-svg", "export-json", "export-xmind", "export-markdown", "export-outline", "export-pdf", "print"])
    expect(items.some(item => item.value === value), value).toBe(true);
});
it("keeps invalid root operations disabled while permitting a child", () => {
  expect(command("add-sibling")?.disabled).toBe(true);
  expect(flatten(mindEditorContextItems(state, true)).find(item => item.value === "remove")?.disabled).toBe(true);
  expect(command("add-child")?.disabled).toBe(false);
});
it("shares hierarchy labels, shortcuts and availability with the context menu", () => {
  const selected = { ...state, selectedIsRoot: false, structure: { ...state.structure, "add-parent": true } };
  const context = flatten(mindEditorContextItems(selected, true));
  expect(context.find(item => item.value === "add-parent")).toEqual(command("add-parent", selected));
  expect(command("add-parent", selected)?.disabled).toBe(false);
  expect(command("add-parent", { ...selected, composing: true })?.disabled).toBe(true);
});
it("distinguishes layout from folding without changing the toolbar label", () => {
  const item = command("layout", { ...state, layout: "logical-left" }) as QuireKitToolbarEntry;
  expect(item.label).toBe("布局");
  expect(item.text).toBe("结构");
  expect(item.items?.[0]?.selectedValue).toBe("layout:logical-left");
  expect(command("layout:logical-left")?.label).toBe("逻辑图（向左）");
  expect(command("collapse-all")?.label).toBe("全部折叠");
  expect(command("layout", { ...state, busy: true })?.disabled).toBe(true);
});
it("uses selection-specific insert guards without disabling the whole menu", () => {
  const none = { ...state, selectedId: null, selectedCount: 0, selectedIsRoot: false };
  expect((command("add-child", none) as QuireKitToolbarEntry).actionDisabled).toBe(true);
  expect(command("add-child", none)?.disabled).toBe(false);
  expect(command("add-free", none)?.disabled).toBe(false);
  expect(command("detail:image", none)?.disabled).toBe(true);
  const multi = { ...none, selectedCount: 2 };
  expect(command("annotation:relation", multi)?.disabled).toBe(false);
  expect(command("detail:marker", multi)?.disabled).toBe(false);
  expect(command("detail:note", multi)?.disabled).toBe(true);
  expect(command("annotation:relation", none)?.disabled).toBe(true);
  // One selected topic starts choosing the target on the canvas.
  expect(command("annotation:relation")?.disabled).toBe(false);
  expect(command("annotation:relation", { ...none, selectedCount: 3 })?.disabled).toBe(true);
});
it("blocks composition and readonly mutations while allowing navigation and export", () => {
  expect(command("file-menu", { ...state, composing: true })?.disabled).toBe(true);
  const readOnly = { ...state, readOnly: true };
  for (const value of ["add-child", "detail:image", "annotation:boundary", "collapse-all", "layout"])
    expect(command(value, readOnly)?.disabled, value).toBe(true);
  for (const value of ["file-menu", "export", "find", "view", "format"])
    expect(command(value, readOnly)?.disabled ?? false, value).toBe(false);
});
it("keeps task order stable through empty and multiple selections", () => {
  const order = mindEditorToolbar(state, true).filter(item => item.kind !== "separator").map(item => item.value);
  expect(order).toEqual(["file-menu", "history", "add-sibling", "add-child", "annotation:relation", "annotation:summary",
    "annotation:boundary", "detail:image", "detail:link", "detail:note", "detail:marker", "detail:labels", "details", "format", "layout", "pointer:marquee", "find", "view"]);
  expect(mindEditorToolbar({ ...state, selectedCount: 0 }, true).filter(item => item.kind !== "separator").map(item => item.value)).toEqual(order);
});
it("labels mind map actions, keeps shared file and history controls icon-only, and drops text when narrow", () => {
  const visible = (entries: readonly QuireKitToolbarEntry[]) => entries.flatMap(item => item.kind === "group" ? item.children ?? [] : [item])
    .filter(item => item.kind !== "separator");
  expect(visible(mindEditorToolbar(state, true)).filter(item => !item.text).map(item => item.value)).toEqual(["file-menu", "undo", "redo"]);
  expect(visible(mindEditorToolbar(state, true, undefined, { labels: false })).filter(item => item.text).map(item => item.value)).toEqual([]);
});
it("presses the marquee switch only in select mode", () => {
  expect((command("pointer:marquee") as QuireKitToolbarEntry).pressed).toBe(false);
  const select = flatten(mindEditorToolbar(state, true, undefined, { pointerMode: "select" }));
  expect((select.find(item => item.value === "pointer:marquee") as QuireKitToolbarEntry).pressed).toBe(true);
  const viewing = flatten(mindEditorToolbar({ ...state, readOnly: true }, true, undefined, { pointerMode: "select" }));
  expect(viewing.find(item => item.value === "pointer:marquee")).toMatchObject({ pressed: false, disabled: true });
});

it("floats the topic toolbar inside the overlay transform and suppresses offscreen selections", () => {
  const frame = {width:300,height:160}, toolbar = {width:110,height:32};
  const bounds = {x:30,y:40,width:20,height:10};
  expect(mindEditorSelectionPosition({x:0,y:0,scale:2},bounds,frame,toolbar)).toEqual({left:"25px",top:"36px",maxWidth:"284px"});
  expect(mindEditorSelectionPosition({x:-60,y:-40,scale:1},bounds,frame,toolbar)).toBeNull();
  expect(mindEditorSelectionPosition({x:-30,y:-40,scale:1},bounds,frame,toolbar)).toEqual({left:"38px",top:"86px",maxWidth:"284px"});
});
