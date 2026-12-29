import { createElement as h, type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { exportToCanvas, mergeLibraryItems } from "@excalidraw/excalidraw";
import type { LibraryItem, LibraryItems } from "@excalidraw/excalidraw/types";
import { exportItems, importItems } from "../library/files";
import { insertShapes } from "../library/insert";
import { itemLabel, selectionItem, validateItems } from "../library/items";
import { templates } from "../library/templates";
import type { PanelProps } from "./types";

/** @param props - Visible library tile. @returns A bounded raster preview, with a text fallback on failure. */
function Thumbnail({ item }: { item: LibraryItem }) {
  const [src, show] = useState("");
  useEffect(() => {
    let live = true;
    void exportToCanvas({
      elements: item.elements, files: {}, appState: { exportBackground: false },
      /** @param width - Padded width. @param height - Padded height. @returns Bounded tile raster. */
      getDimensions(width: number, height: number) {
        const scale = Math.min(216 / width, 144 / height);
        return { width: Math.ceil(width * scale), height: Math.ceil(height * scale), scale };
      }
    }).then((canvas: HTMLCanvasElement) => { if (live) show(canvas.toDataURL()); }).catch(() => { if (live) show(""); });
    return () => { live = false; };
  }, [item]);
  return h("span", { className: "qk-board-tile__image" }, src && h("img", { alt: "", src }));
}

/**
 * @param props - Live library and host controls. Native selection commands share this same collection.
 * @returns The local asset picker with search and explicit file operations.
 */
export function Gallery({ english, items, current, editable, temporary, owner, focus }: PanelProps) {
  const builtin = useMemo(() => templates(english), [english]);
  const file = useRef<HTMLInputElement>(null);
  const [query, search] = useState("");
  const [error, report] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, showPage] = useState(0);
  const [removing, confirm] = useState<string>();
  const [personal, switchTab] = useState(false);
  const limit = 12;
  const matches = (personal ? items : builtin).map((item, i) => ({
    item, name: itemLabel(item, (english ? "Shape " : "图形 ") + (i + 1))
  })).filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const start = Math.min(page * limit, Math.max(0, Math.floor((matches.length - 1) / limit) * limit));
  const failed = english ? "Check the library format and size. Images and web pages cannot be saved here."
    : "请检查素材格式和大小，图片和网页暂不能收藏。";
  const disabled = busy || !editable();

  /** @param mine - Whether to show locally saved shapes. */
  function changeTab(mine: boolean): void {
    switchTab(mine); showPage(0); search(""); confirm(undefined); report("");
  }

  /** @param change - Apply the action to the latest collection, even after a slow import. @returns Completion of the native write. */
  async function update(change: (previous: LibraryItems) => LibraryItems): Promise<void> {
    if (!editable()) return;
    await current().updateLibrary({ libraryItems: previous => editable() ? validateItems(change(previous)) : previous });
    changeTab(true);
  }

  /** @param source - Selected library file, or the selected canvas objects when omitted. @returns Import completion. */
  async function add(source?: File): Promise<void> {
    report(""); setBusy(true);
    try {
      if (source) {
        const incoming = await importItems(source);
        if (editable()) await update(previous => mergeLibraryItems(previous, incoming));
      } else {
        const picked = selectionItem(current());
        if (picked) await update(previous => [picked, ...previous]);
        else report(english ? "Select a shape on the canvas first." : "请先在画布上选择图形。");
      }
    } catch { report(failed); }
    finally { setBusy(false); }
  }

  /** @param id - Identity of the item confirmed for removal. @returns Completion of the personal library update. */
  async function remove(id: string): Promise<void> {
    setBusy(true);
    try { await update(previous => previous.filter(item => item.id !== id)); }
    catch { report(failed); }
    finally { setBusy(false); }
  }

  const placeholder = english ? "Search library" : "搜索素材";
  const empty = query ? (english ? "No matches" : "没有匹配的素材")
    : english ? "Select shapes and save them here, or import a library file." : "选中画布上的图形后收藏，或导入本地素材文件。";
  const tiles = matches.slice(start, start + limit).map(({ item, name }) =>
    h("div", { key: item.id, className: "qk-board-tile" },
      h("button", {
        type: "button", disabled, title: name, "aria-label": (english ? "Insert " : "插入") + name,
        onClick: () => {
          if (!editable()) return;
          insertShapes(current(), item.elements);
          focus();
        }
      }, h(Thumbnail, { item }), h("span", null, name)),
      personal && h("button", {
        type: "button", className: "qk-board-tile__remove", disabled,
        "aria-label": (english ? "Remove " : "移除") + name, onClick: () => confirm(item.id)
      }, "×"),
      removing === item.id && h("div", { className: "qk-board-tile__confirm" },
        h("button", { type: "button", disabled, onClick: () => void remove(item.id) }, english ? "Remove" : "移除"),
        h("button", { type: "button", onClick: () => confirm(undefined) }, english ? "Cancel" : "取消"))));

  return h("div", { className: "qk-board-gallery" },
    h("div", { className: "qk-board-tabs" },
      h("button", { type: "button", "aria-pressed": !personal, onClick: () => changeTab(false) }, english ? "Built-in" : "内置素材"),
      h("button", { type: "button", "aria-pressed": personal, onClick: () => changeTab(true) }, (english ? "On this device" : "我的素材") + " (" + items.length + ")")),
    h("input", { type: "search", "aria-label": placeholder, placeholder, value: query,
      onChange: (event: ChangeEvent<HTMLInputElement>) => { search(event.target.value); showPage(0); confirm(undefined); } }),
    h("div", { className: "qk-board-gallery__list" },
      temporary && h("p", { role: "status" }, english ? "Storage unavailable. Export to keep these items." : "无法保存到本机，请导出素材备份。"),
      error && h("p", { role: "alert" }, error),
      !matches.length && h("p", null, empty),
      h("div", { className: "qk-board-tiles" }, tiles),
      matches.length > limit && h("div", { className: "qk-board-row" },
        h("button", { type: "button", disabled: !start, onClick: () => showPage(start / limit - 1) }, english ? "Previous" : "上一页"),
        h("button", { type: "button", disabled: start + limit >= matches.length, onClick: () => showPage(start / limit + 1) }, english ? "Next" : "下一页"))),
    h("button", { type: "button", disabled, className: "qk-board-primary", onClick: () => void add() }, english ? "Save selection" : "收藏选中图形"),
    h("div", { className: "qk-board-row" },
      h("input", { ref: file, hidden: true, type: "file", accept: ".excalidrawlib,.json", onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const picked = event.target.files?.[0]; event.target.value = "";
        if (picked) void add(picked);
      } }),
      h("button", { type: "button", disabled, onClick: () => file.current?.click() }, english ? "Import library" : "导入素材"),
      h("button", { type: "button", disabled: !items.length, onClick: () => exportItems(owner, items) }, english ? "Export my items" : "导出我的素材")));
}
