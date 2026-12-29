import { createElement as h, Fragment } from "react";
import { DefaultSidebar, MainMenu, Sidebar } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { Gallery } from "./gallery";
import type { PanelProps } from "./types";

const library = "quirekit-library", help = "quirekit-help";

/**
 * Toolbar, keyboard and command palette all enter via the same public application state.
 * Only redirect the two built-in surfaces. Search must remain in the native sidebar.
 * @param api - Current mounted editor.
 * @param state - Native UI change, independent of the document revision.
 * @param english - Active interface language.
 */
export function routePanels(api: ExcalidrawImperativeAPI, state: AppState, english: boolean): void {
  if (state.openDialog?.name === "help") {
    api.updateScene({ appState: { openDialog: null, openSidebar: { name: help } } });
  } else if (state.openSidebar?.name === "default" && state.openSidebar.tab === "library") {
    api.toggleSidebar({ name: library, force: true });
  }
  // The native validator suggests the vendor's issue tracker even for unsupported URL schemes.
  if (state.toast?.message.includes("GitHub")) {
    api.setToast({ message: english ? "Use a full HTTP or HTTPS URL without credentials." : "请输入不含账号和密码的完整 HTTP 或 HTTPS 网址。", closable: true });
  }
}

/** @param props - Current board language. @returns Offline keyboard and interaction reference. */
function Help({ english }: Pick<PanelProps, "english">) {
  const shortcuts = [
    [english ? "Select" : "选择", "V"], [english ? "Pan" : "平移画布", "H"],
    [english ? "Rectangle" : "矩形", "R"], [english ? "Ellipse" : "椭圆", "O"],
    [english ? "Arrow" : "箭头", "A"], [english ? "Text" : "文字", "T"],
    [english ? "Draw" : "自由书写", "P"], [english ? "Frame" : "画框", "F"],
    [english ? "Link" : "编辑链接", "⌘ / Ctrl + K"], [english ? "Find" : "查找", "⌘ / Ctrl + F"],
    [english ? "Group" : "组合", "⌘ / Ctrl + G"], [english ? "Undo" : "撤销", "⌘ / Ctrl + Z"],
    [english ? "Fit drawing" : "适应画布", "Shift + 1"]
  ];
  return h("div", { className: "qk-board-help" },
    h("h3", null, english ? "Keyboard shortcuts" : "键盘快捷键"),
    h("dl", null, shortcuts.map(([title, key]) =>
      h("div", { key: title }, h("dt", null, title), h("dd", null, h("kbd", null, key))))),
    h("h3", null, english ? "Website cards" : "网页卡片"),
    h("p", null, english ? "Choose Web Embed in More tools, draw a frame and enter a URL. Click its center to load a trusted site. Some sites block embedding."
      : "在更多工具中选择「嵌入网页」，拖出画框并填写网址。点击中央后可加载信任的网站。部分网站会拒绝嵌入。"),
    h("h3", null, english ? "Personal library" : "我的素材"),
    h("p", null, english ? "Save selected shapes to this browser. Export them to reuse on another device." : "收藏的图形保存在当前浏览器。换设备时可以导出再导入。"));
}

const icon = h("svg", { width: 17, height: 17, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.65, "aria-hidden": true },
  h("rect", { x: 3, y: 3, width: 7, height: 7, rx: 1.5 }),
  h("rect", { x: 3, y: 14, width: 7, height: 7, rx: 1.5 }),
  h("rect", { x: 14, y: 14, width: 7, height: 7, rx: 1.5 }),
  h("circle", { cx: 17.5, cy: 6.5, r: 3.5 }));

/**
 * @param props - Live host port. UI belongs to the same lazy React root as the drawing controls.
 * @returns Local menu and named sidebars for both desktop and phone layouts.
 */
export function Panels(props: PanelProps) {
  const { english, current } = props;
  const libraryTitle = english ? "Library" : "素材库";
  const helpTitle = english ? "Help" : "帮助";
  return h(Fragment, null,
    h(MainMenu, { children: [
      h(MainMenu.DefaultItems.SaveAsImage, { key: "image" }),
      h(MainMenu.DefaultItems.SearchMenu, { key: "find" }),
      h(MainMenu.Item, { key: "help", onSelect: () => current().toggleSidebar({ name: help, force: true }), shortcut: "?", children: helpTitle }),
      h(MainMenu.DefaultItems.ClearCanvas, { key: "clear" }),
      h(MainMenu.Separator, { key: "separator" }),
      h(MainMenu.DefaultItems.ChangeCanvasBackground, { key: "background" })
    ] }),
    h(DefaultSidebar.Trigger, { tab: "library", title: libraryTitle, icon, children: libraryTitle }),
    h(Sidebar, { name: library, className: "qk-board-panel", children: [
      h(Sidebar.Header, { key: "header", children: h("strong", null, libraryTitle) }),
      h(Gallery, { ...props, key: "gallery" })
    ] }),
    h(Sidebar, { name: help, className: "qk-board-panel", children: [
      h(Sidebar.Header, { key: "header", children: h("strong", null, helpTitle) }),
      h(Help, { english, key: "help" })
    ] }));
}
