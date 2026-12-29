import type { FlowNavigation } from "../navigation/types";
import { projectCanvasZoomTools, projectHistoryTools } from "@quirekit/editor-ui/workspace";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { FlowchartEditorState } from "@quirekit/flowchart-x6";
import { flowStructureItems } from "../structure";
import { flowArrangeItems } from "../arrange";
import { flowFileItems } from "./files";

/**
 * Main toolbar: the file menu (☰) first, then history, the text-labelled insert entry, icon-only formatting with
 * split color buttons, and icon-only object settings. Buttons keep
 * fixed positions across selections.
 * @param state - Small selection/history state.
 * @param ready - Mount availability.
 * @returns Stable task groups without graph reads.
 */
export function flowEditorToolbar(state: FlowchartEditorState, ready: boolean): readonly QuireKitToolbarEntry[] {
  const disabled = !ready || state.readOnly || state.composing || state.presenting, selected = disabled || state.selectionLocked || !state.selectedIds.length;
  const onlyImages = !!state.selectedShapes.length && state.selectedShapes.every(shape => shape === "image");
  return [
    { value: "files", label: "文件", icon: "menu", kind: "menu", trigger: "disclosure", indicator: false, attributes: { "data-flow-file-actions": "true" }, disabled: !ready || state.composing, items: flowFileItems(state) },
    { value: "sep-files", label: "", kind: "separator" },
    ...projectHistoryTools(state, disabled, { undo: "撤销", redo: "重做", undoHint: "撤销 · Ctrl/⌘ Z", redoHint: "重做 · Ctrl/⌘ Shift Z" }),
    { value: "sep-history", label: "", kind: "separator" },
    { value: "structure", label: "插入与结构", text: "插入", icon: "insert", kind: "menu", trigger: "disclosure", disabled, items: flowStructureItems(state) },
    { value: "sep-insert", label: "", kind: "separator" },
    { value: "format-painter", label: state.paintingFormat ? "取消格式刷" : "格式刷", icon: "formatPainter", kind: "toggle", pressed: state.paintingFormat,
      disabled: !ready || state.composing || state.presenting || (!state.paintingFormat && (disabled || state.selectedIds.length !== 1)), tooltip: "选中来源后点击，再点同类型目标 · Escape 取消" },
    { value: "fill", label: "填充颜色", icon: "fillColor", kind: "custom", renderer: "color", disabled: disabled || onlyImages || state.selectionLocked || !state.selectedStyle.nodeCount },
    { value: "stroke", label: "描边颜色", icon: "outlineColor", kind: "custom", renderer: "color", disabled: selected || onlyImages },
    { value: "color", label: "文字颜色", icon: "textColor", kind: "custom", renderer: "color", disabled: disabled || onlyImages || state.selectionLocked || !state.selectedStyle.nodeCount },
    { value: "font", label: "文字样式", icon: "type", kind: "disclosure", indicator: true, contentRenderer: "typography",
      disabled: selected || state.selectedKind !== "node" || state.selectedShapes.every(shape => shape === "group" || shape === "image") },
    { value: "sep-objects", label: "", kind: "separator" },
    { value: "object", label: "图形属性", icon: "hexagon", kind: "disclosure", indicator: true, contentRenderer: "object", disabled: selected || !state.selectedShapes.length },
    { value: "line", label: "连线设置", icon: "spline", kind: "custom", renderer: "style", disabled: selected || !state.selectedStyle.edgeCount },
    { value: "alignment", label: "对齐与尺寸", icon: "alignStartVertical", kind: "disclosure", indicator: true, contentRenderer: "alignment", dismissal: "cancel", disabled: selected || state.selectedShapes.length < 2 },
    { value: "arrange", label: "排列图形", icon: "layers", kind: "menu", trigger: "disclosure", disabled, items: flowArrangeItems(state) },
  ];
}
/** @param state - Viewport projection. @param ready - Mount availability. @param open - Current navigation panels. @returns Compact viewport controls. */
export function flowViewportToolbar(state: FlowchartEditorState, ready: boolean, open: FlowNavigation = {}): readonly QuireKitToolbarEntry[] {
  const disabled = !ready || state.composing;
  return [
    ...projectCanvasZoomTools(state.scale, disabled, { zoomOut: "缩小", zoomReset: "恢复 100%", zoomIn: "放大" }),
    { value: "sep-zoom", label: "", kind: "separator" },
    { value: "fit", label: "适应画布", icon: "maximize", disabled },
    { value: "fit-selection", label: "适应选区", icon: "scan", disabled: disabled || !state.selectedIds.length },
    { value: "view-search", label: "查找图形", icon: "textSearch", kind: "toggle", pressed: !!open.search, disabled },
    { value: "view-overview", label: "画布缩略图", icon: "panelBottom", kind: "toggle", pressed: !!open.overview, disabled },
  ];
}
