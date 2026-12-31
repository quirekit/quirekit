import { penControl, eraserControl } from "./format/pen";
import { cropImage } from "./format/crop";
import { arrangeControl } from "./format/arrange";
import { brushPicker } from "./format/brush";
import { surfacePicker } from "./format/surface";
import { v4 as uuid } from "uuid";
import { regionTarget, isRegion } from "../model/regions";
import { connector } from "../model/connector";
import { connectorOptions } from "./format/connector";
import { canCollect } from "../library/storage";
import { fileCard } from "../files/reference";
import { sizeControls } from "./format/size";
import { notePicker } from "./format/notes";
import { selectionAction } from "../input/actions";
import { colorControls } from "./colors";
import { editText } from "../input/text";
import { editableTarget, sticky } from "../model/objects";
import type { Board } from "../session";
import { arrowBar } from "./arrows";
import type { WhiteboardFormat } from "../types";
import { button, node } from "./dom";
import { selectionItems } from "./selection";
import { editAddress } from "../web/layer";

/** @param board - Live workspace. @param bar - Floating selection anchor. @param bindRow - Mounted viewport contents. */
export function styleBar(board: Board, bar: HTMLElement, bindRow: (row: HTMLElement | null) => void): void {
  const items: WhiteboardFormat[] = [];
  // A choice in the multi-property inspector updates the live rows without closing its portal.
  const retained = bar.querySelector<HTMLElement>(".qk-board-format-host[data-retain]");
  if (!retained) bar.replaceChildren();
  // Replacing this anchor invalidates stale color, size and appearance commits together.
  const host = retained ?? (board.options.onControls ? node(board, "div", "qk-board-slot qk-board-format-host") : bar);
  if (board.tool === "arrow" && !board.readOnly) arrowBar(board, bar);
  else populate(board, host, items);
  // A committed format replaces its trigger. Return shortcuts to this board,
  // without intercepting focus while a form or an uncommitted popup is active.
  for (const entry of items) {
    if (entry.kind === "command" || entry.kind === "surface") continue;
    const commit = entry.commit;
    entry.commit = (value: string | null) => {
      if (value === null || !host.isConnected) return;
      commit(value);
      if (host.isConnected || !board.root.isConnected || board.editing) return;
      board.root.focus({ preventScroll: true });
      // WebKit may clear focus while disposing the portaled color picker.
      board.win.requestAnimationFrame(() => {
        if (board.root.isConnected && board.owner.activeElement === board.owner.body && !board.editing)
          board.root.focus({ preventScroll: true });
      });
    };
  }
  if (items.length && !retained && host !== bar) bar.append(host);
  board.options.onControls?.("selection", items.length ? [
    // A new portal needs new controls. Reusing the detached combobox lets its
    // close handler restore focus into the replacement after a selection edit.
    { kind: "toolbar", bindRow, key: (host.dataset.portal ??= uuid()), target: host, items, label: board.t("对象工具栏", "Object toolbar") }
  ] : []);
}

/** @param board - Live workspace. @param bar - Lifetime of these commands. @param controls - Ordered toolbar items. */
function populate(board: Board, bar: HTMLElement, controls: WhiteboardFormat[]): void {
  const selected = board.selection, item = selected[0], pen = board.tool === "freedraw";
  if (board.readOnly) return;
  if (board.tool === "eraser") return eraserControl(board, bar, controls);
  if (board.tool === "note") return notePicker(board, bar, controls);
  if (!pen && !item) {
    if (board.preset && !board.editing) {
      surfacePicker(board,bar,controls);
      colorControls(board,bar,controls);
      sizeControls(board,bar,controls);
    }
    return;
  }
  const actions = selectionItems(board, selected);
  /** @param entry - Shared action, also available to the standalone host. */
  function add(entry: Extract<WhiteboardFormat, { kind: "command" }>): void {
    if (board.options.onControls) controls.push(entry);
    else {
      const control = button(board, entry.label, entry.icon, entry.execute);
      if (entry.action) control.dataset.action = entry.action;
      if (entry.className) control.classList.add(entry.className);
      if (entry.menu) control.setAttribute("aria-haspopup", "menu");
      control.disabled = !!entry.disabled;
      bar.append(control);
    }
  }
  if (selected.length === 1 && item && board.sources.available(item))
    add({ kind: "command", label: board.t("查看文件", "View file"), icon: "fileText", execute: () => board.sources.inspect(item) });
  if (selected.length === 1 && item)
    for (const { value, label, icon, disabled } of board.sources.actions(item))
      add({ kind: "command", label, icon, disabled: !!disabled, execute: () => void board.sources.act(item, value) });
  if (!selected.some(e => e.locked) && !(item && fileCard(item))) {
    arrangeControl(board,bar,controls);
    if (item?.type==="image"){
      if(selected.length===1)add({kind:"command",label:board.t("裁剪图片","Crop image"),icon:"crop",execute:()=>cropImage(board,item)});
      surfacePicker(board,bar,controls);
    }
    if (!item || (item.type !== "image" && item.type !== "embeddable")) {
      const notes = selected.filter(sticky);
      const line = connector(selected);
      if (line) connectorOptions(board, bar, controls, line);
      if (notes.length === 1 && selected.filter(e => !e.containerId).length <= 2) notePicker(board, bar, controls, notes[0]);
      if (pen || selected.every(e => e.type === "freedraw")) brushPicker(board, bar, controls, pen);
      else surfacePicker(board, bar, controls);
      colorControls(board, bar, controls);
      sizeControls(board, bar, controls);
      if (pen) penControl(board, bar, controls);
    }
    if (pen || !item) return;
    const target = editableTarget(selected);
    if (target && ["rectangle", "ellipse", "diamond", "text", "arrow", "line"].includes(target.type) && !sticky(target)) {
      const label = selected.some(e => e.type === "text") ? board.t("编辑文字", "Edit text") : board.t("添加文字", "Add text");
      add({ kind: "command", label, icon: "textCursorInput", shortcut: ["Enter"], className: "qk-board-edit-text",
        execute: () => editText(board, target, target) });
    }
    if (item.type === "embeddable")
      add({ kind: "command", label: board.t("修改网址", "Edit URL"), icon: "globe", execute: () => editAddress(board, item) });
  }
  for (const action of actions) {
    const grouping = action.value === "group" || action.value === "ungroup";
    if (!grouping && actions.length > 1 && !["autoWidth", "region", "duplicate", "delete"].includes(action.value)) continue;
    if (action.value === "duplicate" && canCollect(selected))
      add({ kind: "command", label: board.t("创建素材", "Create asset"), icon: "folderPlus", action: "create", execute: () => board.createAsset?.() });
    add({
      kind: "command", label: action.label, icon: action.icon!, disabled: !!action.disabled,
      ...(action.value === "region" ? { pressed: isRegion(regionTarget(selected)!) } : {}),
      ...(grouping ? { className: "qk-board-group" } : { action: action.value }),
      ...(typeof action.shortcut === "string" ? { shortcut: action.shortcut.split(/\+|(?<=[⇧⌘])/u) } : {}),
      execute: () => {
        selectionAction(board, action.value);
        board.root.focus({ preventScroll: true });
      }
    });
  }
  if (actions.length <= 1) return;
  add({
    kind: "command", label: board.t("更多选区操作", "More selection actions"), icon: "moreHorizontal",
    menu: true, className: "qk-board-selection-menu",
    execute: () => {
      const rect = bar.querySelector(".qk-board-selection-menu")!.getBoundingClientRect();
      board.selectionMenu?.({ x: rect.right, y: rect.bottom + 4 });
    }
  });
}
