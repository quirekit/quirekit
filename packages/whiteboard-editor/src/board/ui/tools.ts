import { local } from "../extensions/preset";
import { glyph } from "./glyphs";
import { shortcut } from "./selection";
import { pageControls } from "../pages/strip";
import { galleryFor } from "../library/gallery";
import { insertImage } from "../input/actions";
import type { Tool } from "../model/types";
import type { WhiteboardControl, WhiteboardFormat } from "../types";
import type { Board } from "../session";
import { button, node } from "./dom";
import { help, observeControls, palette, trackTools } from "./palette";
import { commands } from "./navigation/commands";
import { searchBoard } from "./search";
import { propertyStrip } from "./format/strip";
import { zoomControls } from "./zoom";

/** @param board - Workspace. @returns Tool activation by keyboard or imperative API. */
export function controls(board: Board) {
  const tools = board.palette;
  const tray = node(board, "div", "qk-board-bar qk-board-tools"),
    bar = node(board, "div", "qk-board-tool-rail"),
    top = node(board, "div", "qk-board-bar qk-board-history");
  const more = node(board, "div", "qk-board-bar qk-board-more"),
    bottom = node(board, "div", "qk-board-bar qk-board-view");
  const style = node(board, "div", "qk-board-bar qk-board-style");
  const strip = propertyStrip(board, style);
  const file = node(board, "input");
  file.type = "file";
  file.accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg";
  file.hidden = true;
  file.onchange = () => {
    const picked = file.files?.[0];
    if (picked) void insertImage(board, picked, board.at);
    file.value = "";
  };
  // Keep the same controls mounted across rotation. The dock only groups them on compact surfaces.
  const dock = node(board, "div", "qk-board-dock");
  const pages = pageControls(board, dock);
  dock.append(tray);
  if (!board.fixedViewport) dock.append(bottom);
  board.root.append(top, more, dock, style, file);
  const gallery = galleryFor(board);
  board.showLibrary = () => gallery();
  board.createAsset = () => gallery(true);
  const updateTools = trackTools(board, bar);
  let historyKey = "";
  observeControls(board, { top, more, style, tray, bar }, strip.measure);
  let language: boolean | undefined,
    locked: boolean | undefined,
    styleKey = "";
  let styleScene = board.scene;
  let source = board.sources.source;
  /** @param tool - Active tool. */
  function choose(tool: Tool): void {
    if (!board.registry.addTools.has(tool) && tool!=="selection" && tool!=="hand") return;
    if (tool === "image" && !board.readOnly) file.click();
    else board.choose(tool);
  }
  /** Rebuild static controls only when the language or permission changes. */
  function build(): void {
    language = board.english;
    source = board.sources.source;
    locked = board.readOnly;
    if (!board.options.onControls) top.replaceChildren();
    [bar, more, bottom].forEach(node => node.replaceChildren());
    tray.replaceChildren(bar, palette(board, choose));
    bar.role = "radiogroup";
    bar.onwheel = event => {
      if (bar.scrollWidth > bar.clientWidth && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault();
        bar.scrollLeft += event.deltaY;
      }
    };
    bar.setAttribute("aria-label", board.t("绘图工具", "Drawing tools"));
    const slots: WhiteboardControl[] = [];
    for (const [tool, zh, en, icon, key] of tools) {
      const label = board.t(zh, en);
      const hint = label;
      const execute = () => choose(tool);
      if (board.options.onControls) {
        const target = node(board, "span", "qk-board-slot qk-board-tool-mount");
        const artwork = icon.startsWith("board") ? glyph(icon) : undefined;
        slots.push({ kind: "tool", target, tool, label, hint, icon, ...(artwork && { artwork }), shortcut: key, execute, active: () => board.tool === tool });
        bar.append(target);
      } else {
        const control = button(board, label, icon, execute);
        control.title = hint + "  " + key;
        control.role = "radio";
        control.dataset.tool = tool;
        bar.append(control);
      }
    }
    historyKey = "";
    if (!board.options.onControls) {
      const undo = button(board, board.t("撤销", "Undo"), "undo", () => board.history());
      undo.dataset.testid = "button-undo";
      top.append(undo, button(board, board.t("重做", "Redo"), "redo", () => board.history(true)));
    }
    const items: Extract<WhiteboardFormat, { kind: "command" }>[] = [];
    more.toggleAttribute("data-picker", !locked && !!source?.pick);
    if (!locked) {
      for(const [id,spec] of board.registry.addToolbarItems){
        items.push({kind:"command",action:"ext-"+id,label:local(spec.label,board.english),icon:spec.icon,
          execute:()=>board.port.commands[spec.command]!(...spec.args??[])});
      }
      if (source?.pick) items.push({ kind: "command", label: board.t("插入文件", "Insert file"), icon: "filePlus", action: "filePlus", execute: () => void board.sources.pick() });
      const label = board.t("素材库", "Library");
      items.push({ kind: "command", label, caption: { text: label }, icon: "shapes", action: "library", execute: () => gallery() });
    }
    const workshop = board.services.workshop;
    if (workshop) items.push({ kind: "command", label: board.t("工作坊", "Workshop"), icon: "users", action: "workshop", execute: () => workshop.open(board) });
    items.push(
      { kind: "command", label: board.t("命令菜单", "Commands"), icon: "command", action: "command", execute: () => commands(board) },
      { kind: "command", label: board.t("搜索", "Search"), icon: "search", action: "search", execute: () => searchBoard(board) },
      { kind: "command", label: board.t("帮助", "Help"), icon: "circleHelp", action: "circleHelp", execute: () => help(board) }
    );
    if (board.options.onControls) {
      const target = node(board, "div", "qk-board-slot");
      more.append(target);
      slots.push({ kind: "toolbar", target, utilities: true, label: board.t("白板工具", "Board tools"), items });
    } else {
      for (const item of items) {
        const action = button(board, item.label, item.icon, item.execute, !!item.caption);
        if (item.action) action.dataset.action = item.action;
        more.append(action);
      }
    }
    strip.mount(slots);
    if (!board.fixedViewport) zoomControls(board, bottom, slots);
    board.options.onControls?.("tools", slots);
  }
  board.refresh = () => {
    if (language !== board.english || locked !== board.readOnly || source !== board.sources.source) {
      styleKey = "";
      build();
    }
    pages();
    board.root.dataset.theme = board.dark ? "dark" : "light";
    board.root.dataset.tool = board.tool;
    board.root.toggleAttribute("data-readonly", board.readOnly);
    board.root.toggleAttribute("data-selection", !!board.selected.size);
    top.hidden = board.readOnly;
    tray.hidden = board.readOnly || !tools.length;
    updateTools();
    const undo = !board.book.past.length, redo = !board.book.future.length;
    const state = String(undo) + redo;
    if (historyKey !== state) {
      historyKey = state;
      if (board.options.onControls) {
        top.classList.add("qk-board-slot");
        board.options.onControls("history", [{ kind: "toolbar", target: top, label: board.t("历史记录", "History"), items: [
          { kind: "command", label: board.t("撤销", "Undo"), icon: "undo", disabled: undo, execute: () => board.history(), testId: "button-undo", shortcut: [shortcut(board,"Z")] },
          { kind: "command", label: board.t("重做", "Redo"), icon: "redo", disabled: redo, execute: () => board.history(true), shortcut: [shortcut(board,"Z",true)] }
        ] }]);
      } else {
        (top.children[0] as HTMLButtonElement).disabled = undo;
        (top.children[1] as HTMLButtonElement).disabled = redo;
      }
    }
    board.refreshZoom();
    const key = [
      board.english,
      board.readOnly,
      board.tool,
      board.dark,
      board.styleVersion,
      board.ink,
      board.lineWidth,
      board.brush,
      board.nib.width,
      board.nib.color,
      board.noteStyle,
      ...board.selection.map(e => e.id + "-" + e.version),
      // Host commands follow the state of the file, not only the selection.
      board.selected.size === 1 && board.selection[0] ? JSON.stringify(board.sources.actions(board.selection[0]).map(({ value, label, icon, disabled }) => [value, label, icon, !!disabled])) : ""
    ].join("/");
    if (key !== styleKey || (board.selected.size && styleScene !== board.scene)) {
      styleScene = board.scene;
      styleKey = key;
      strip.update();
    }
  };
  board.win.addEventListener("resize", () => board.draw(), { signal: board.lifetime.signal });
  return {
    choose,
    gallery,
    shortcut: (key: string) => {
      const command=board.registry.addKeyboardShortcuts.get(key.toUpperCase());
      if(command)return board.port.commands[command]!();
      const tool = tools.find(t => t[4] === key.toUpperCase());
      if (tool) choose(tool[0]);
      return !!tool;
    }
  };
}
