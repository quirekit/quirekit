import { chooseWhiteboardPages } from "../../files/exchange/append";
import { extensionItems } from "../../extensions/panels";
import { replayInk } from "../../show/playback";
import { present } from "../../show/present";
import { exportPassages, exportTopics, importTopics } from "../../files/topics/transfer";
import type { QuireKitCommandPaletteGroup, QuireKitCommandPaletteItem } from "@quirekit/ui/shared";
import { editableOutput, staticOutput } from "../../files/output";
import { selectionAction } from "../../input/actions";
import type { Board } from "../../session";
import { node, panel, button } from "../dom";
import { help } from "../palette";
import { searchBoard } from "../search";
import { selectionItems } from "../selection";
import { editLink, openLink } from "./links";

/** @param board - Workspace used for both availability and execution. */
export function commands(board: Board): void {
  if (board.editing || board.dragging) return;
  const t = board.t.bind(board),
    label = t("命令菜单", "Commands");
  const pane = panel(board, "commands", label);
  const target = node(board, "div", "qk-board-slot");
  pane.append(target);
  const groups: QuireKitCommandPaletteGroup[] = [];
  const actions = new Map<string, () => void>();
  let items: QuireKitCommandPaletteItem[] = [];
  /** @param key - Identity. @param label - Localized heading. */
  function group(key: string, label: string): void {
    items = [];
    groups.push({ key, label, items });
  }
  /** @param key - Stable command. @param label - Localized name. @param execute - Active route. */
  function add(key: string, label: string, execute: () => void): void {
    items.push({ key, label, keywords: [key] });
    actions.set(key, execute);
  }
  const selection = board.selection;
  const root = selection.find((item) => !item.containerId);
  if (!board.readOnly) {
    group("insert", t("插入", "Insert"));
    if (!board.fixedViewport)
      add("append-pages", t("从文件追加白板页", "Append pages from file"), () => chooseWhiteboardPages(board));
    add("outline", t("粘贴 Markdown 大纲", "Paste Markdown outline"), () => void importTopics(board));
    board.services.conversion?.commands(board, add, root);
    add("library", t("素材库", "Library"), () => board.showLibrary?.());
    if (root && root.type !== "embeddable" && !root.locked)
      add("link", t("对象链接", "Object link"), () => editLink(board, root));
  }
  if (root?.link) add("open", t("打开链接", "Open link"), () => openLink(board, root));
  group("view", t("视图", "View"));
  const { collaboration, workshop } = board.services;
  if (collaboration && (!board.readOnly || board.room))
    add(
      "sharing",
      board.room
        ? t("退出协作", "Leave collaboration")
        : board.options.transport
        ? t("加入协作", "Join collaboration")
        : t("在本机标签页间协作", "Collaborate across local tabs"),
      () => collaboration.toggle(board)
    );
  if (workshop) add("workshop",t("工作坊","Workshop"),()=>workshop.open(board));
  add("playback", t("笔迹回放", "Replay strokes"), () => replayInk(board));
  add("present", t("开始演示","Present"), () => present(board));
  if (!board.fixedViewport) {
    add("map", board.map.visible() ? t("隐藏小地图", "Hide minimap") : t("显示小地图", "Show minimap"), () => board.map.toggle());
    add("fit", t("适应画布", "Fit canvas"), () => board.fit());
    if (selection.length) add("focus", t("缩放到选区", "Zoom to selection"), () => board.fit(selection));
  }
  add("find", t("查找文字", "Find text"), () => searchBoard(board));
  add("help", t("画布操作", "Canvas controls"), () => help(board));
  if (!board.readOnly)
    for (const mode of ["objects", "grid"] as const) {
      if(mode==="grid"&&!board.registry.names.has("grid"))continue;
      const name = mode === "objects" ? t("对象吸附", "Snap to objects") : t("网格吸附", "Snap to grid");
      add(mode, (mode === board.snap ? t("关闭", "Disable ") : t("开启", "Enable ")) + name, () => {
        board.snap = board.snap === mode ? "off" : mode;
        board.draw();
      });
    }
  group("output", t("导出", "Export"));
  const scope = selection.length ? t("选区", "selection") : t("本页", "page");
  for (const [key, name] of [
    ["qmind", "QMind"], ["md", t("Markdown 大纲", "Markdown outline")], ["json", t("思维导图 JSON", "mind map JSON")],
    ["xmind", "XMind"], ["block", t("可编辑白板文档", "editable Markdown board")]
  ] as const) {
    if ((key === "qmind" || key === "json" || key === "xmind") && !board.services.conversion) continue;
    add("export-" + key, t("将" + scope + "导出为 " + name, "Export " + scope + " as " + name), () => void exportTopics(board, key));
  }
  if (!board.fixedViewport) {
    if (board.services.conversion)
      add("notes-qmind", t("全板关联文字导出为 QMind", "Export all linked text as QMind"), () => void exportPassages(board));
    add("notes-md", t("全板关联文字导出为 Markdown", "Export all linked text as Markdown"), () => void exportPassages(board, "md"));
    if (board.services.conversion)
      add("notes-xmind", t("全板关联文字导出为 XMind", "Export all linked text as XMind"), () => void exportPassages(board, "xmind"));
  }
  add("svg", t("导出整页 SVG", "Export page as SVG"), () => void staticOutput(board, "svg", false));
  if (selection.length) add("vector", t("导出选区 SVG", "Export selection as SVG"), () => void staticOutput(board, "svg", true));
  for (const format of ["PNG", "SVG"] as const) {
    add("editable" + format, t("导出" + scope + "为可编辑 " + format, "Export " + scope + " as editable " + format),
      () => void editableOutput(board, format, !!selection.length));
  }
  add("copyPNG", t("复制为 PNG", "Copy as PNG"), () => void staticOutput(board, "copyPNG", !!selection.length));
  add("copySVG", t("复制为 SVG", "Copy as SVG"), () => void staticOutput(board, "copySVG", !!selection.length));
  extensionItems(board,group,add);
  const editable = selectionItems(board, selection).filter((row) => !row.disabled);
  if (editable.length) {
    group("edit", t("选区", "Selection"));
    for (const row of editable) add(row.value, row.label, () => selectionAction(board, row.value));
  }
  /** @param key - Enabled command selected in this instance. */
  function run(key: string): void {
    if (board.panel !== pane) return;
    board.closePanel();
    board.root.focus({ preventScroll: true });
    actions.get(key)?.();
  }
  if (board.options.onControls) {
    board.options.onControls("commands", [{ kind: "commands", target, label, groups, run }]);
    pane.addEventListener("close", () => board.options.onControls?.("commands", []), { once: true });
  } else {
    const input = node(board, "input"),
      results = node(board, "div");
    input.type = "search";
    input.setAttribute("aria-label", label);
    target.append(input, results);
    const filter = () =>
      results.replaceChildren(
        ...groups
          .flatMap((g) => g.items)
          .filter((item) => item.label.toLowerCase().includes(input.value.toLowerCase()))
          .map((item) => button(board, item.label, "", () => run(item.key), true))
      );
    input.oninput = filter;
    filter();
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) results.querySelector("button")?.click();
    };
  }
  board.win.requestAnimationFrame(() => target.querySelector("input")?.focus({ preventScroll: true }));
}
