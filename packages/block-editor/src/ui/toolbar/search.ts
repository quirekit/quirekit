import type { Editor, EditorEvents } from "@quirekit/core";
import { getSearchSnapshot } from "@quirekit/extension-search";

/**
 * @param editor - Session at the time a panel opens.
 * @returns A literal search task retaining the initial selection through replacements.
 */
export function createBlockSearch(editor: Editor) {
  const initial = editor.state.pm.selection;
  const query = initial.to - initial.from <= 200 ? editor.state.doc.textBetween(initial.from, initial.to, " ") : "";
  let scope = initial.empty ? undefined : { from: initial.from, to: initial.to };
  /** @returns Only the retained result summary is read on each transaction. */
  function snapshot() { return { ...getSearchSnapshot(editor.state.pm), scoped: !!scope }; }
  return {
    query, snapshot,
    /** @param receive - Host state sink. @returns Unsubscribe and release the search highlights. */
    subscribe(receive: (value: ReturnType<typeof snapshot>) => void) {
      /** @param event - Applied transactions, including plugin-appended edits. */
      function sync(event: EditorEvents["transaction"]) {
        for (const tr of [event.transaction, ...event.appendedTransactions]) {
          if (!scope || !tr.docChanged) continue;
          const from = tr.mapping.map(scope.from, 1);
          const to = tr.mapping.map(scope.to, -1);
          scope = to > from ? { from, to } : undefined;
        }
        receive(snapshot());
      }
      editor.on("transaction",sync);
      return () => { editor.off("transaction",sync); if (!editor.isDestroyed) editor.commands.clearSearch(); };
    },
    /** @param text - Literal query. @param options - Case, word boundary and initial-selection choices. */
    search(text: string, options: readonly string[]) {
      const limited = options.includes("selection");
      if (!text || (limited && !scope)) { editor.commands.clearSearch(); return; }
      editor.commands.setSearchQuery(text, { caseSensitive: options.includes("case"), wholeWord: options.includes("word") }, limited ? scope : undefined);
      editor.commands.findNext();
    },
    /** @param text - Replacement text. @param all - Replace all admitted results in one history group. */
    replace(text: string, all: boolean) {
      if (!editor.isEditable) return;
      editor.commands.closeHistory?.();
      if (all) editor.commands.replaceAllSearchMatches(text);
      else editor.commands.replaceSearchMatch(text);
      editor.commands.closeHistory?.();
    }
  };
}

/**
 * @param editor - Command owner for this workspace.
 * @param host - Content host, excluding inputs and embedded editors.
 * @param event - Keyboard intent in the editor's bubbling event path.
 * @returns The panel to open when the editor owns this shortcut.
 */
export function blockSearchShortcut(editor: Editor, host: HTMLElement | null | undefined, event: KeyboardEvent) {
  if (!editor.commands.setSearchQuery || event.defaultPrevented || event.isComposing || !(event.metaKey || event.ctrlKey)
    || !host?.contains(event.target as Node) || !editor.view.hasFocus()) return;
  const key = event.key.toLowerCase();
  if (key !== "f" && key !== "h") return;
  event.preventDefault(); event.stopPropagation();
  return key === "h" ? "replace" : "find";
}
