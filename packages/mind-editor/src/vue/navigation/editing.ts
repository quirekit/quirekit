import { nextTick, ref, type Ref } from "vue";
import type { MindMapEditor, MindMapEditorCommand, MindMapEditorState, MindMapOutlineEntry } from "@quirekit/mind-map-simple";

/** Inputs of outline editing; everything acts through the editor, so the canvas and the outline share one selection and history. */
export interface MindEditorOutlineEditingOptions {
  /** @returns Current editor lifetime. */ editor(): MindMapEditor;
  /** Selection, permission and composition state. */ readonly state: MindMapEditorState;
  /** @returns Current preorder outline. */ entries(): readonly MindMapOutlineEntry[];
  /** Expanded outline branches; renaming a hidden topic opens its ancestors. */ readonly expanded: Ref<string[]>;
  /** Element containing the outline tree. */ readonly tree: Ref<HTMLElement | undefined>;
  /** @param reason - Command failure. */ report(reason: unknown): void;
}

/** Keys of the outline and the command each runs on the selected topic. */
const KEY_COMMANDS: readonly { readonly key: string; readonly shift?: boolean; readonly alt?: boolean; readonly command: MindMapEditorCommand }[] = [
  { key: "Tab", command: "indent" }, { key: "Tab", shift: true, command: "outdent" },
  { key: "Delete", command: "remove" }, { key: "Backspace", command: "remove" },
  { key: "ArrowUp", shift: true, alt: true, command: "move-up" }, { key: "ArrowDown", shift: true, alt: true, command: "move-down" },
];

/**
 * Edits the map from its outline like a document outline: F2 or double-click renames in place, Enter adds a
 * topic below and names it, Tab and Shift + Tab change its level, Delete removes it and Alt + Shift + arrows
 * reorder it. Focus stays in the outline; the canvas follows through the shared selection.
 * @param options - Editor, state and the tree element.
 * @returns Rename state, its actions and the tree key handler.
 */
export function useMindEditorOutlineEditing(options: MindEditorOutlineEditingOptions) {
  const renaming = ref<string>(), draft = ref("");
  const writable = () => !options.state.readOnly && !options.state.composing;
  /** @param id - Topic whose ancestors open in the outline so its row is visible. */
  function showRow(id: string): void {
    const entries = options.entries(), open = new Set(options.expanded.value);
    for (let parent = entries.find(item => item.id === id)?.parentId; parent; parent = entries.find(item => item.id === parent)?.parentId ?? null) open.add(parent);
    if (open.size !== options.expanded.value.length) options.expanded.value = [...open];
  }
  /** @param id - Topic whose outline row takes keyboard focus once the outline has re-rendered the change. */
  async function focusRow(id: string | null | undefined): Promise<void> {
    if (!id) return;
    await nextTick(); showRow(id);
    await nextTick(); await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    // A branch takes focus on its control row; a leaf on its tree item.
    const value = CSS.escape(id), tree = options.tree.value;
    (tree?.querySelector<HTMLElement>(`[role="button"][data-value="${value}"]`) ?? tree?.querySelector<HTMLElement>(`[role="treeitem"][data-value="${value}"]`))
      ?.focus({ preventScroll: false });
  }
  /** @param id - Topic to rename in place; its ancestors open so the field is visible. */
  function startRename(id: string | null | undefined): void {
    const entry = options.entries().find(item => item.id === id);
    if (!id || !entry || !writable()) return;
    showRow(id);
    renaming.value = id; draft.value = entry.text;
    void nextTick(() => {
      const field = options.tree.value?.querySelector<HTMLInputElement>("[data-qk-outline-rename]");
      field?.focus({ preventScroll: false }); field?.select();
    });
  }
  /** Saves the typed name, then returns focus to its row. */
  function commitRename(): void {
    const id = renaming.value, entry = options.entries().find(item => item.id === id);
    if (!id) return;
    renaming.value = undefined;
    const saved = entry && draft.value !== entry.text ? options.editor().setTopicText(id, draft.value) : Promise.resolve();
    void saved.catch(options.report).then(() => focusRow(id));
  }
  /** Leaves the name unchanged. */
  function cancelRename(): void { const id = renaming.value; renaming.value = undefined; void focusRow(id); }
  /** @param command - Structure command on the selected topic. @returns Completion; a created topic opens for naming. */
  async function run(command: MindMapEditorCommand): Promise<void> {
    if (!writable() || options.state.busy) return;
    // A removed topic hands the selection to the row above it in its branch, or to its parent.
    const all = options.entries(), at = command === "remove" ? all.findIndex(item => item.id === options.state.selectedId) : -1;
    const removed = all[at], above = removed ? all.slice(0, at).reverse().find(item => item.parentId === removed.parentId) : undefined;
    const fallback = removed ? above?.id ?? removed.parentId : null;
    try {
      await options.editor().execute(command, { editText: false });
      if (command === "add-child" || command === "add-sibling") startRename(options.editor().getState().selectedId);
      else {
        if (fallback) options.editor().select(fallback, false);
        await focusRow(options.editor().getState().selectedId);
      }
    } catch (reason) { options.report(reason); }
  }
  /** @param event - Key on the outline tree; the rename field handles its own keys. */
  function treeKey(event: KeyboardEvent): void {
    if (event.isComposing || event.keyCode === 229 || (event.target as Element).closest("[data-qk-outline-rename]")) return;
    const id = options.state.selectedId, plain = !event.altKey && !event.ctrlKey && !event.metaKey;
    // Undo and redo need no selection: after a deletion nothing is selected.
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault(); event.stopPropagation(); void run(event.shiftKey ? "redo" : "undo"); return;
    }
    if (!id || options.state.selectedCount !== 1) return;
    let handled = true;
    if (event.key === "F2" && plain && !event.shiftKey) startRename(id);
    else if (event.key === "Enter" && plain && !event.shiftKey) void run(options.state.selectedIsRoot ? "add-child" : "add-sibling");
    else {
      const match = KEY_COMMANDS.find(item => item.key === event.key && !!item.shift === event.shiftKey && !!item.alt === event.altKey);
      if (match && !event.ctrlKey && !event.metaKey) void run(match.command);
      else handled = false;
    }
    if (handled) { event.preventDefault(); event.stopPropagation(); }
  }
  /** @param event - Key in the rename field. */
  function renameKey(event: KeyboardEvent): void {
    event.stopPropagation();
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") { event.preventDefault(); commitRename(); }
    else if (event.key === "Escape") { event.preventDefault(); cancelRename(); }
  }
  return { renaming, draft, startRename, commitRename, cancelRename, run, treeKey, renameKey };
}
