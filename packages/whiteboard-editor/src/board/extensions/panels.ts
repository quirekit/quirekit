import { downloadWhiteboardFile } from "../../ui/download";
import type { WhiteboardControl } from "../types";
import { sameTaskSource } from "@quirekit/whiteboard-core";
import { addPassage, addPassages, canAddPassage } from "./passages";
import { compareSource } from "./compare";
import { resolveSource, taskSource, revealSource, verifiedReferences } from "./source";
import { scopedScene } from "../model/subset";
import { validated } from "../model/scene";
import { button, iconControl, node, panel } from "../ui/dom";
import type { Board } from "../session";
import { local } from "./preset";

/** @param board - Owner of the surface. @param name - Installed panel.
 * @returns Whether the panel mounted. Every exit, including a failed mount, aborts its signal. */
export function openPanel(board: Board, name: string): boolean {
  const spec = board.registry.addPanels.get(name);
  if (!spec) return false;
  const pane = panel(board, "extension", local(spec.label, board.english));
  const container = node(board, "div");
  pane.append(container);
  const life = new AbortController();
  pane.addEventListener("close", () => life.abort(), { once: true });
  const close = () => {
    if (board.panel !== pane) return;
    board.closePanel();
    board.root.focus({ preventScroll: true });
  };
  try {
    const destination = board.book.state;
    const scope = board.selected.size ? "selection" : "page";
    const source = taskSource(board, scope);
    const signal = life.signal;
    const isCurrent = () =>
      !signal.aborted &&
      !board.readOnly &&
      sameTaskSource(source, taskSource(board, board.selected.size ? "selection" : "page"));
    signal.addEventListener("abort", () => board.options.onControls?.("extension", []), { once: true });
    let comparison: ReturnType<typeof compareSource>;
    spec.mount({
      container,
      close,
      commands: board.port.commands,
      signal,
      english: board.english,
      source,
      isCurrent,
      setHeading(title) {
        const heading = pane.querySelector(".qk-board-heading strong");
        if (heading && !signal.aborted) heading.textContent = title;
      },
      compareSource: () => {
        if (source.items.length) comparison ??= compareSource(board, pane, signal, isCurrent);
      },
      previewSource(target) {
        if (!target) {
          comparison?.();
          return "shown";
        }
        if (!isCurrent() || board.dragging || board.editing) return "changed";
        const allowed = new Set(source.items.map(item => item.id));
        if (target.items.some(item => !allowed.has(item.id))) return "missing";
        const items = resolveSource(board,target);
        if (typeof items === "string") return items;
        comparison ??= compareSource(board, pane, signal, isCurrent);
        if (!comparison) return "missing";
        comparison(items);
        return "shown";
      },
      onSourcePress(visit) {
        const allowed = new Set(source.items.map(item => item.id));
        const inspect = (id: string) => {
          if (signal.aborted || !allowed.has(id)) return false;
          const live = taskSource(board, "page");
          if (source.documentId !== live.documentId || source.pageId !== live.pageId) return false;
          return visit(id, { ...live, scope, items: live.items.filter(item => allowed.has(item.id)) });
        };
        const clear = () => {
          if (board.inspectSource === inspect) board.inspectSource = undefined;
          signal.removeEventListener("abort", clear);
        };
        if (!signal.aborted) {
          board.inspectSource = inspect;
          signal.addEventListener("abort", clear, { once: true });
        }
        return clear;
      },
      async runTask(id, input) {
        signal.throwIfAborted();
        const task = board.adapters.tasks[id];
        if (!task) throw new Error("unavailable panel task");
        if (!isCurrent()) throw new DOMException("Source changed", "AbortError");
        const result = await task({ ...input, scope, signal });
        if (!isCurrent()) throw new DOMException("Source changed", "AbortError");
        return result;
      },
      ...(canAddPassage(board) ? {
        insertLinkedText: (target: typeof source, text: string) =>
          signal.aborted ? board.t("面板已关闭", "Panel closed") : addPassage(board, target, text),
        insertLinkedTexts: (passages) =>
          signal.aborted ? board.t("面板已关闭", "Panel closed") : addPassages(board, passages)
      } : {}),
      originalPage(target) {
        if (!isCurrent()) return;
        const allowed = new Set(source.items.map(item => item.id));
        if (target.items.some(item => !allowed.has(item.id))) return;
        const originals = resolveSource(board, target);
        if (!Array.isArray(originals)) return;
        // Referenced object IDs must survive transfer. Selection cloning normally assigns new IDs.
        const page = scopedScene(board.scene);
        const included = new Set(originals);
        const elements = page.elements.filter(item => included.has(item));
        const images = new Set(elements.filter(item => item.type === "image").map(item => item.fileId));
        const files = Object.fromEntries(Object.entries(page.files).filter(([key]) => images.has(key)));
        return structuredClone({ ...page, elements, files });
      },
      ...(!board.room && !board.fixedViewport ? {
        appendPage(scene) {
          if (!isCurrent() || board.panel !== pane || board.book.state !== destination || board.room || board.fixedViewport ||
              board.composing || board.dragging || board.editing || scene.quirekitPages) return;
          const incoming = validated(structuredClone(scene));
          const before = board.book.state;
          board.transition(() => board.book.append(incoming));
          if (board.book.state !== before) return taskSource(board, "page");
        }
      } : {}),
      verifiedReferences: (target) => signal.aborted ? { ...target, items: [] } : verifiedReferences(board, target),
      reveal: (target) => (signal.aborted ? "missing" : revealSource(board, target)),
      actions(target, items) {
        if (signal.aborted || !container.contains(target)) return;
        const controls: WhiteboardControl[] = [];
        target.replaceChildren(
          ...items.map(({ label, icon, execute, caption, key }) => {
            if (!caption) return iconControl(board, controls, label, icon, execute);
            if (!board.options.onControls) return button(board, label, icon, execute, true);
            const host = node(board, "span", "qk-board-slot");
            controls.push({ kind: "action", label, icon, target: host, execute, ...(key ? { key } : {}) });
            return host;
          })
        );
        board.options.onControls?.("extension", controls);
      }
    });
    return true;
  } catch {
    close();
    board.warn(board.t("无法打开面板", "Could not open the panel."));
    return false;
  }
}

/** @param board - Owning session. @param id - Installed format. @param accept - Picker type filter. */
function openFile(board: Board, id: string, accept: string): void {
  const picker = node(board, "input");
  const source = board.book.state;
  picker.type = "file";
  picker.accept = accept;
  picker.onchange = async () => {
    const file = picker.files?.[0];
    if (!file || board.lifetime.signal.aborted) return;
    const result = source === board.book.state && (await board.adapters.importFile(id, file).catch(() => false));
    if (!result && !board.lifetime.signal.aborted) board.warn(board.t("未导入文件", "The file was not imported."));
  };
  picker.click();
}

/** @param board - Active session. @param group - Begin a populated section.
 * @param add - Register an entry with the existing command palette in either host. */
export function extensionItems(
  board: Board,
  group: (key: string, label: string) => void,
  add: (key: string, label: string, run: () => void) => void
): void {
  const registry = board.registry,
    t = board.t.bind(board);
  if (
    !registry.addExporters.size &&
    (board.readOnly || !(registry.addPanels.size || registry.addImporters.size || registry.addToolbarItems.size))
  )
    return;
  group("extensions", t("扩展", "Extensions"));
  if (!board.readOnly) {
    for (const [id, spec] of registry.addPanels)
      add("panel." + id, local(spec.label, board.english), () => board.port.commands.openPanel!(id));
    for (const [id, spec] of registry.addToolbarItems) {
      if (spec.command === "openPanel" && registry.addPanels.has(String(spec.args?.[0]))) continue;
      add("action." + id, local(spec.label, board.english), () =>
        board.port.commands[spec.command]!(...(spec.args ?? []))
      );
    }
    for (const [id, spec] of registry.addImporters)
      add("import." + id, local(spec.label, board.english), () => openFile(board, id, spec.accept ?? ""));
  }
  // The visible scope is also the scope passed to the writer. An empty selection cannot widen it.
  const scope = board.selection.length ? "selection" : "page";
  for (const [id, spec] of registry.addExporters) {
    const suffix = scope === "selection" ? t("选区", "Selection") : t("本页", "Page");
    add("export." + id, local(spec.label, board.english) + " · " + suffix, async () => {
      const name = board.book.current.title.trim() || board.options.document.title?.trim() || t("白板", "Whiteboard");
      const ext = (spec.extension ?? id).replace(/[^a-z0-9_-]/gi, "") || "bin";
      try {
        const data = await board.adapters.exportFile(id, { scope });
        if (!board.lifetime.signal.aborted) downloadWhiteboardFile(board.owner, data, name + "." + ext);
      } catch {
        if (!board.lifetime.signal.aborted) board.warn(t("未导出文件", "The file was not exported."));
      }
    });
  }
}
