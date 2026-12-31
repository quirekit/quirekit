import {local} from "../../extensions/preset";
import {staticOutput} from "../../files/output";
import {openLink,editLink} from "../../ui/navigation/links";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { canCollect } from "../../library/storage";
import { fileCard } from "../../files/reference";
import { pick } from "../../model/geometry";
import { createItem, editableTarget } from "../../model/objects";
import type { Point } from "../../model/types";
import type { Board } from "../../session";
import { selectionItems, shortcut } from "../../ui/selection";
import { searchBoard } from "../../ui/search";
import { editAddress } from "../../web/layer";
import { selectAll, selectionAction } from "../actions";
import type { bindClipboard } from "../clipboard";
import { editText } from "../text";

/**
 * Build only the actions relevant to the resolved target, with closures scoped to this opening.
 * @param board - Active workspace.
 * @param at - Exact scene position requested by the user.
 * @param clipboard - Keyboard and menu transfer owner.
 * @param gallery - This mount's material library.
 * @returns Menu entries and a dispatcher limited to their enabled commands.
 */
export function contextCommands(
  board: Board,
  at: Point,
  clipboard: ReturnType<typeof bindClipboard>,
  gallery: (create?: boolean) => void
) {
  const selected = board.selection,
    t = board.t.bind(board);
  const items: QuireKitMenuEntry[] = [];
  const actions = new Map<string, () => void>();
  /** @param row - Public menu entry. @param run - Valid action for this target. */
  function add(row: QuireKitMenuEntry, run: () => void): void {
    items.push(row);
    if (!row.disabled) actions.set(row.value, run);
  }
  /** Separate related commands without adding empty headings. */
  function separate(): void {
    items.push({ kind: "separator", value: "divider-" + items.length, label: "" });
  }
  const file = board.readOnly ? pick(board.scene.elements, at, 4 / board.camera.k) : selected.length === 1 ? selected[0] : undefined;
  const linked=file??selected.find(item=>!item.containerId);
  if(linked?.link)add({value:"openLink",label:t("打开链接","Open link"),icon:"externalLink"},()=>openLink(board,linked));
  if (file && board.sources.available(file)) {
    add({ value: "file", label: t("查看文件", "View file"), icon: "fileText" }, () => board.sources.inspect(file));
    for (const { value, label, icon, disabled } of board.sources.actions(file))
      add({ value: "file-" + value, label, icon, disabled: !!disabled }, () => void board.sources.act(file, value));
    const flow = board.readOnly ? [] : board.relations.connected(file);
    if (flow.length) add({ value: "connected", label: t("选中相连的文件", "Select connected files"), icon: "network" }, () => board.select(flow));
    separate();
  }
  if (board.readOnly) {
    add({ value: "find", label: t("查找文字", "Find text"), icon: "search", shortcut: shortcut(board, "F") }, () => searchBoard(board));
  } else {
    for(const [id,spec] of board.registry.addContextMenuItems){
      const args=spec.args??[];
      add({value:"ext-"+id,label:local(spec.label,board.english),icon:spec.icon,disabled:!board.port.can()[spec.command]!(...args)},
        ()=>board.port.commands[spec.command]!(...args));
    }
    const locked = selected.some(item => item.locked);
    if (board.loop && !locked)
      add({ value: "transform", label: t("调整大小和旋转", "Resize and rotate"), icon: "mousePointer2", shortcut: "V" },
        () => board.choose("selection"));
    const target = editableTarget(selected);
    if (target && !fileCard(target) && !locked) {
      if (target.type === "embeddable")
        add({ value: "url", label: t("修改网址", "Edit URL"), icon: "globe" }, () => editAddress(board, target));
      else add({ value: "edit", label: t("编辑文字", "Edit text"), icon: "textCursorInput" }, () => editText(board, at, target));
      separate();
    }
    if (selected.length) {
      if (!locked)
        add({ value: "cut", label: t("剪切", "Cut"), icon: "scissors", shortcut: shortcut(board, "X") }, () => clipboard.copy(true));
      add({ value: "copy", label: t("复制", "Copy"), icon: "copy", shortcut: shortcut(board, "C") }, () => clipboard.copy(false));
    }
    add(
      { value: "paste", label: t("粘贴", "Paste"), icon: "clipboardPaste", shortcut: shortcut(board, "V") },
      () => void clipboard.paste(at)
    );
    if (!selected.length) {
      separate();
      for(const [mode,label] of [["grid",t("吸附网格","Snap to grid")],["objects",t("吸附对象","Snap to objects")]] as const)
        add({value:mode,label,icon:board.snap===mode?"check":mode==="grid"?"gridlines":"alignCenterVertical"},()=>{
          board.snap=board.snap===mode?"off":mode;
          board.draw();
        });
      add({ value: "note", label: t("新建便签", "New sticky note"), icon: "stickyNote" }, () => {
        const paper = createItem("note", at);
        paper.x -= paper.width / 2;
        paper.y -= paper.height / 2;
        editText(board, at, paper, true);
      });
      add({ value: "text", label: t("添加文字", "Add text"), icon: "type" }, () => editText(board, at));
      if (board.sources.source?.pick)
        add({ value: "pick", label: t("插入文件", "Insert file"), icon: "filePlus" }, () => void board.sources.pick(at));
      add({ value: "gallery", label: t("素材库", "Library"), icon: "shapes" }, () => gallery());
      separate();
      add(
        {
          value: "all",
          label: t("全选", "Select all"),
          icon: "scan",
          shortcut: shortcut(board, "A"),
          disabled: !board.scene.elements.some(e => !e.isDeleted)
        },
        () => selectAll(board)
      );
    } else {
      add({value:"copyPNG",label:t("复制为 PNG","Copy as PNG"),icon:"image"},()=>void staticOutput(board,"copyPNG",true));
      add({value:"copySVG",label:t("复制为 SVG","Copy as SVG"),icon:"copy"},()=>void staticOutput(board,"copySVG",true));
      if(linked && !locked && linked.type!=="embeddable" && selected.filter(e=>!e.containerId).length===1)
        add({value:"link",label:t("对象链接","Object link"),icon:"link"},()=>editLink(board,linked));
      const operations = selectionItems(board, selected);
      const duplicate = operations.find(row => row.value === "duplicate");
      if (duplicate) add(duplicate, () => selectionAction(board, duplicate.value));
      if (canCollect(selected)) add({ value: "create", label: t("创建素材", "Create asset"), icon: "folderPlus" }, () => gallery(true));
      separate();
      for (const row of operations) {
        if (row === duplicate) continue;
        if (row.value === "front" && operations[0]?.value !== "front") separate();
        if (row.value === "lock" && !locked) separate();
        add(row, () => selectionAction(board, row.value));
      }
    }
  }
  if (!board.fixedViewport && (!selected.length || board.readOnly))
    add({ value: "fit", label: t("适应画布", "Fit to screen"), icon: "maximize", shortcut: "0" }, () => board.fit());
  return { items, actions };
}
