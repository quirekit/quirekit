import type { QuireKitMenuEntry } from "@quirekit/ui";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { canRecognizeInk } from "../model/ink/recognize";
import { canAddPassage } from "../extensions/passages";
import { bindingPair } from "../input/structure";
import { regionTarget, isRegion } from "../model/regions";
import { layerRange } from "../model/layers";
import { groupingAction } from "../model/objects";
import type { Item } from "../model/types";
import type { Board } from "../session";

/** @param board - Keyboard owner. @param key - Command key. @param shift - Extended shortcut. @returns The current platform's shortcut. */
export function shortcut(board: Board, key: string, shift = false): string {
  const mac = /Mac|iPhone|iPad/.test(board.win.navigator.platform);
  return (mac ? (shift ? "⇧⌘" : "⌘") : shift ? "Ctrl+Shift+" : "Ctrl+") + key;
}

/** @param board - Workspace. @param selected - Stable selection in paint order. @returns Shared toolbar and context operations. */
export function selectionItems(board: Board, selected: readonly Item[]): QuireKitMenuEntry[] {
  const t = board.t.bind(board);
  if (board.readOnly || !selected.length) return [];
  const items: QuireKitMenuEntry[] = [];
  const label = selected.length === 1 ? selected[0] : undefined;
  if (label?.type === "text" && whiteboardRecord(label.customData) && whiteboardRecord(label.customData.quirekitSource))
    items.push({ value: "locateSource", label: t("定位原迹", "Locate source"), icon: "scan" });
  if (selected.some(item => item.locked)) return [...items, { value: "lock", label: t("解锁", "Unlock"), icon: "lockOpen" }];
  if (label && !board.fixedViewport && canRecognizeInk(label) &&
      ["line", "rectangle", "ellipse", "diamond"].some((type) => board.registry.addTools.has(type)))
    items.push({ value: "recognizeInk", label: t("转为标准图形", "Convert to shape"), icon: "shapes" });
  if (canAddPassage(board) && selected.some((item) => item.type === "freedraw"))
    items.push({ value: "linkedText", label: t("添加关联文字", "Add linked text"), icon: "fileText" });
  if (selected.length === 1 && selected[0]!.type === "text" && !selected[0]!.containerId && selected[0]!.autoResize === false)
    items.push({ value:"autoWidth", icon:"moveHorizontal", label: t("恢复自动宽度", "Restore auto width") });
  const command=groupingAction(selected);
  if(command==="ungroup")
    items.push({ value: "ungroup", label: t("取消组合", "Ungroup"), icon: "ungroup", shortcut: shortcut(board, "G", true) });
  else if (command==="group") items.push({ value: "group", label: t("组合", "Group"), icon: "group", shortcut: shortcut(board, "G") });
  if(board.innerGroup)items.push({value:"outside",label:t("退出组合","Exit group"),icon:"ungroup",shortcut:"Esc"});
  else if(command==="ungroup")items.push({value:"inside",label:t("进入组合","Enter group"),icon:"group"});
  if (board.services.workshop) items.push({value:"comment",label:t("添加评论","Add comment"),icon:"messageSquarePlus"});
  const pair=bindingPair(selected);
  if(pair)items.push(pair.label.containerId?{value:"unbindText",label:t("解除文字绑定","Unbind text"),icon:"linkOff"}
    :{value:"bindText",label:t("绑定文字","Bind text"),icon:"link"});
  items.push({value:"flipX",label:t("水平翻转","Flip horizontally"),icon:"flipHorizontal"},
    {value:"flipY",label:t("垂直翻转","Flip vertically"),icon:"flipVertical"});
  const part = regionTarget(selected);
  if (part) items.push({ value: "region", icon: "crop", label: isRegion(part)
    ? t("取消导出分区", "Remove export region") : t("设为导出分区", "Set as export region") });
  items.push({value:"copyStyle",label:t("复制样式","Copy style"),icon:"clipboardCopy"},
    {value:"pasteStyle",label:t("粘贴样式","Paste style"),icon:"clipboard",disabled:!board.styleSample});
  const { up, down } = layerRange(board.scene.elements, board.selected);
  items.push(
    { value: "front", label: t("移到顶层", "Bring to front"), icon: "chevronsUp", disabled: !up, shortcut: "Shift+]" },
    { value: "raise", label: t("上移一层", "Bring forward"), icon: "arrowUp", disabled: !up, shortcut: "]" },
    { value: "lower", label: t("下移一层", "Send backward"), icon: "arrowDown", disabled: !down, shortcut: "[" },
    { value: "back", label: t("移到底层", "Send to back"), icon: "chevronsDown", disabled: !down, shortcut: "Shift+[" },
    { value: "lock", label: t("锁定", "Lock"), icon: "lock" },
    { value: "duplicate", label: t("创建副本", "Duplicate"), icon: "files", shortcut: shortcut(board, "D") },
    { value: "delete", label: t("删除", "Delete"), icon: "trash", tone: "danger", shortcut: "Delete" }
  );
  return items;
}
