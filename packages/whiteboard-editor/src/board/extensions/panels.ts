import { downloadWhiteboardFile } from "../../ui/download";
import type { WhiteboardControl } from "../types";
import { sameTaskSource } from "@quirekit/whiteboard-core";
import { taskSource, revealSource } from "./source";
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
    const scope = board.selected.size ? "selection" : "page";
    const source = taskSource(board, scope);
    const signal = life.signal;
    const isCurrent = () =>
      !signal.aborted &&
      !board.readOnly &&
      sameTaskSource(source, taskSource(board, board.selected.size ? "selection" : "page"));
    signal.addEventListener("abort", () => board.options.onControls?.("extension", []), { once: true });
    spec.mount({
      container,
      close,
      commands: board.port.commands,
      signal,
      english: board.english,
      source,
      isCurrent,
      async runTask(id) {
        signal.throwIfAborted();
        const task = board.adapters.tasks[id];
        if (!task) throw new Error("unavailable panel task");
        if (!isCurrent()) throw new DOMException("Source changed", "AbortError");
        const result = await task({ scope, signal });
        if (!isCurrent()) throw new DOMException("Source changed", "AbortError");
        return result;
      },
      reveal: (target) => (signal.aborted ? "missing" : revealSource(board, target)),
      actions(target, items) {
        if (signal.aborted || !container.contains(target)) return;
        const controls: WhiteboardControl[] = [];
        target.replaceChildren(
          ...items.map(({ label, icon, execute, caption }) => {
            if (!caption) return iconControl(board, controls, label, icon, execute);
            if (!board.options.onControls) return button(board, label, icon, execute, true);
            const host = node(board, "span", "qk-board-slot");
            controls.push({ kind: "action", label, icon, target: host, execute });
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
