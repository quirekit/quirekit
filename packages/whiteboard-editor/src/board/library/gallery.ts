import { categoriesOf, organize } from "./organize";
import { thumbnail } from "./thumbnail";
import type { Board } from "../session";
import type { WhiteboardControl } from "../types";
import { button, iconControl, node, panel } from "../ui/dom";
import { templates } from "./catalog/create";
import { bindAssetDrag } from "./drag";
import { insertAsset } from "./placement";
import { asset, canCollect, libraryFor } from "./storage";
import type { Asset } from "./types";

/** @param board - Workspace. @returns Per-mount library panel opener. */
export function galleryFor(board: Board) {
  const library = libraryFor(board);
  let cache: { english: boolean; items: Asset[] } | undefined;
  /** @param collect - Start a named asset without writing until the user confirms. */
  return (collect = false) => {
    if (board.readOnly) return;
    if (!collect && board.root.dataset.panel === "gallery") {
      board.closePanel();
      return;
    }
    const pane = panel(board, "gallery", board.t("素材库", "Library"));
    const t = board.t.bind(board);
    const heading = pane.querySelector("strong")!;
    const hint = board.win.matchMedia("(pointer: coarse)").matches
      ? board.t("长按拖动，轻点插入", "Hold to drag, tap to insert")
      : board.t("拖到画布或点击插入", "Drag or click to insert");
    const status = node(board, "small", "qk-board-library-hint");
    status.role = "status";
    pane.querySelector(".qk-board-heading strong")?.after(status);
    let query = "";
    const search = node(board, "div", "qk-board-slot qk-board-library-search");
    const tabs = node(board, "div", "qk-board-slot qk-board-tabs"),
      grid = node(board, "div", "qk-board-grid"),
      actions = node(board, "div", "qk-board-library-actions");
    const alert = node(board, "div");
    alert.role = "alert";
    const previews = new WeakMap<HTMLElement, Asset>();
    const cancelDrag = bindAssetDrag(board, pane, grid, previews, status);
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries)
        if (isIntersecting) {
          const asset = previews.get(target as HTMLElement);
          if (asset) target.prepend(thumbnail(board, asset));
          observer.unobserve(target);
        }
    });
    pane.addEventListener("close", () => observer.disconnect(), { once: true });
    const file = node(board, "input");
    file.type = "file";
    file.accept = ".excalidrawlib,.json";
    file.hidden = true;
    if (cache?.english !== board.english) cache = { english: board.english, items: templates(board) };
    const catalog = cache.items;
    const categories = node(board, "div", "qk-board-categories");
    let chosen = "";
    pane.addEventListener("close", () => board.options.onControls?.("library", []), { once: true });
    /** @param source - Current collection. */
    function filters(source: readonly Asset[]): void {
      const names = categoriesOf(source);
      if (!names.includes(chosen)) chosen = "";
      categories.hidden = !names.length;
      categories.replaceChildren();
      for (const name of ["", ...names]) {
        const option = node(board, "button", "", name || board.t("全部", "All"));
        option.type = "button";
        option.dataset.category = name;
        option.setAttribute("aria-pressed", String(name === chosen));
        option.onclick = () => {
          chosen = name;
          render();
        };
        categories.append(option);
      }
    }
    let personal = false;
    /** @param entry - Detached selection or existing asset. @param name - Suggested title. */
    function edit(entry: Asset, name: string): void {
      cancelDrag();
      observer.disconnect();
      pane.dataset.form = "";
      heading.textContent = library.items.includes(entry) ? t("编辑素材", "Edit asset") : t("创建素材", "Create asset");
      organize(board, grid, library.items, entry, name, save, render);
    }
    /** @param entry - Library shape set. @returns Existing title or a concise text-based suggestion. */
    function caption(entry: Asset): string {
      return (entry.name || String(entry.elements.find(e => e.type === "text")?.text ?? "").trim() || t("图形", "Shape")).slice(0,64);
    }
    /** @param mine - Show personal assets. */
    function switchTab(mine: boolean): void {
      query = "";
      chosen = "";
      personal = mine;
      render();
    }
    /** Report a failure without replacing the current file or collection. */
    function fail(): void {
      alert.textContent = board.t("无法更新素材库，请检查文件、选区和本机存储", "Check the file, selection and local storage.");
    }
    /** @param items - New collection. */
    function save(items: Asset[]): void {
      try {
        library.save(items);
        alert.textContent = "";
        switchTab(true);
      } catch {
        fail();
      }
    }
    /** Rebuild the filtered results with continuous scrolling. */
    function render(): void {
      cancelDrag();
      observer.disconnect();
      grid.replaceChildren();
      grid.scrollTop = 0;
      delete pane.dataset.form;
      heading.textContent = t("素材库", "Library");
      const controls: WhiteboardControl[] = [];
      filters(personal ? library.items : catalog);
      const count = board.t("我的素材", "My library") + " (" + library.items.length + ")";
      const label = t("搜索素材", "Search library"), builtin = t("内置", "Built in");
      if (board.options.onControls) {
        controls.push({ kind: "search", target: search, label, value: query, change: value => { query = value; render(); } },
          { kind: "modes", label: t("素材来源", "Asset source"), target: tabs,
            value: personal ? "mine" : "builtins", items: [{ label: builtin, value: "builtins" }, { label: count, value: "mine" }],
            commit: value => switchTab(value === "mine") });
      } else {
        let input = search.querySelector("input");
        if (!input) {
          input = node(board,"input");
          input.type = "search";
          input.placeholder = label;
          input.oninput = () => { query = input!.value; render(); };
          search.append(input);
        }
        input.value = query;
        tabs.replaceChildren(button(board,builtin,"layoutGrid",()=>switchTab(false),true),button(board,count,"bookmark",()=>switchTab(true),true));
      }
      const items = (personal ? library.items : catalog)
        .map(entry => ({
          entry,
          name: caption(entry)
        }))
        .filter(
          ({ entry, name }) =>
            (!chosen || entry.category === chosen) &&
            (name + " " + (personal ? entry.category ?? "" : entry.tags ?? "")).toLowerCase().includes(query.trim().toLowerCase())
        );
      for (const { entry, name } of items) {
        const cell = node(board, "div", "qk-board-cell");
        const tile = button(board, board.t("插入", "Insert ") + name, "plus", () => insertAsset(board, entry));
        tile.removeAttribute("title");
        tile.setAttribute("aria-description", hint);
        tile.className = "qk-board-tile";
        tile.replaceChildren(node(board, "span", "", name));
        previews.set(tile, entry);
        observer.observe(tile);
        cell.append(tile);
        if (personal) {
          const manage = iconControl(board, controls, t("编辑素材“" + name + "”", 'Edit asset “' + name + '”'), "edit", () => edit(entry, name));
          if (board.options.onControls) controls[controls.length - 1]!.key = "manage-" + entry.id;
          manage.classList.add("qk-board-organize-button");
          cell.append(manage);
        }
        grid.append(cell);
      }
      if (!items.length) grid.append(node(board, "span", "", board.t("暂无素材", "No items")));
      const target = node(board, "span", "qk-board-slot");
      const create = t("创建素材", "Create asset");
      const disabled = !canCollect(board.selection);
      if (board.options.onControls) controls.push({kind:"action",target,label:create,icon:"plus",execute:saveSelection,disabled});
      else {
        const add = button(board,create,"plus",saveSelection,true);
        add.disabled = disabled;
        target.append(add);
      }
      actions.replaceChildren(target,
        iconControl(board, controls, t("浏览社区素材","Community libraries"), "externalLink", () => {
          board.win.open("https://libraries.excalidraw.com/", "_blank", "noopener,noreferrer");
        }),
        iconControl(board, controls, t("导入素材库","Import library"), "upload", () => file.click()),
        iconControl(board, controls, t("导出我的素材","Export my library"), "download", library.download, !library.items.length));
      board.options.onControls?.("library", controls);
    }
    file.onchange = async () => {
      const picked = file.files?.[0];
      file.value = "";
      if (!picked) return;
      try {
        await library.load(picked);
        alert.textContent = "";
        switchTab(true);
      } catch {
        fail();
      }
    };
    /** Keep the proposed asset separate from persistent entries until confirmation. */
    function saveSelection(): void {
      if (!canCollect(board.selection)) return;
      const entry = asset(board.selection);
      edit(entry, caption(entry));
    }
    if (library.temporary)
      pane.append(node(board, "small", "", board.t("本机存储不可用，本次素材仅临时保存", "Local storage unavailable. Temporary library.")));
    pane.append(search, tabs, categories, grid, actions, alert, file);
    if (collect && canCollect(board.selection)) saveSelection();
    else {
      render();
      if (board.win.matchMedia("(pointer:fine)").matches)
        board.win.requestAnimationFrame(() => search.querySelector("input")?.focus({ preventScroll: true }));
    }
  };
}
