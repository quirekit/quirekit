import { canQuickCreate, flowQuickCreateItems } from "./connected";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import type { FlowchartEditorState } from "@quirekit/flowchart-x6";
import { flowArrangeItems } from "./arrange";

/**
 * Context actions sharing the toolbar's command identities. Blank canvas offers only canvas actions; a selection offers
 * at most ten frequent ones. Actions that cannot apply to the current selection are left out instead of greyed out.
 * @param state - Current selection and permission.
 * @returns Menu entries for the pointer's target.
 */
export function flowContextItems(state: FlowchartEditorState): readonly QuireKitMenuEntry[] {
  const none = !state.selectedIds.length, disabled = state.readOnly || state.composing, selected = disabled || none || state.selectionLocked;
  if (none) return [
    { value: "clipboard-paste", label: "粘贴", icon: "clipboardPaste", shortcut: "Ctrl/⌘ V", disabled },
    { value: "select-all", label: "全选", shortcut: "Ctrl/⌘ A", disabled: state.composing },
    { value: "sep-canvas", label: "", kind: "separator" },
    { value: "fit", label: "适应画布", icon: "maximize", disabled: state.composing },
  ];
  const arrange = flowArrangeItems(state), grouping = arrange.find(item => item.value === "group" || item.value === "ungroup");
  const image = state.selectedShapes[0] === "image";
  return [
    { value: image ? "media-edit" : "edit-text", label: image ? "编辑图片" : "编辑文字", icon: image ? "image" : "textCursorInput", shortcut: "F2", disabled: selected },
    ...(canQuickCreate(state) ? [{ value: "quick-create", label: "添加相连图形", icon: "workflow", kind: "submenu" as const, children: flowQuickCreateItems() }] : []),
    { value: "sep-clipboard", label: "", kind: "separator" },
    { value: "clipboard-copy", label: "复制", icon: "clipboardCopy", shortcut: "Ctrl/⌘ C", disabled: state.composing },
    { value: "clipboard-cut", label: "剪切", icon: "scissors", shortcut: "Ctrl/⌘ X", disabled: selected },
    { value: "clipboard-paste", label: "粘贴", icon: "clipboardPaste", shortcut: "Ctrl/⌘ V", disabled },
    ...(state.selectedShapes.length ? [{ value: "duplicate", label: "创建副本", icon: "copy", shortcut: "Ctrl/⌘ D", disabled: selected }] : []),
    { value: "sep-objects", label: "", kind: "separator" },
    ...(grouping ? [{ ...grouping, shortcut: grouping.value === "group" ? "Ctrl/⌘ G" : "Ctrl/⌘ Shift G", disabled }] : []),
    { value: state.selectionLocked ? "unlock" : "lock", label: state.selectionLocked ? "解锁" : "锁定", icon: state.selectionLocked ? "lockOpen" : "lock", disabled },
    { value: "layers", label: "层级", icon: "layers", kind: "submenu", disabled: selected, children: [
      { value: "layer-front", label: "置于顶层" }, { value: "layer-forward", label: "上移一层" },
      { value: "layer-backward", label: "下移一层" }, { value: "layer-back", label: "置于底层" },
    ] },
    { value: "sep-delete", label: "", kind: "separator" },
    { value: "delete", label: "删除", icon: "trash", tone: "danger", shortcut: "Delete", disabled: selected },
  ];
}
