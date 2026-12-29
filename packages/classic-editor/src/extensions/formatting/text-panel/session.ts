import type { QuireEditor } from "@quirekit/core";
import type { ClassicEditorLocale } from "@classic/types";
import { textPanelMessage } from "./copy";
import { classicTextCommands } from "./commands";
import { projectClassicTextPanel } from "./projection";
import type { TextPanelMessage } from "./types";

/**
 * @param editor - Native command and selection owner.
 * @param locale - Current presentation language.
 * @returns Text inspector with no listeners until mounted.
 */
export function createClassicTextPanel(editor: QuireEditor, locale: () => ClassicEditorLocale) {
  let previous: QuireEditor["state"]["pm"] | undefined;
  let projected: ReturnType<typeof projectClassicTextPanel> | undefined;
  /** @returns One immutable projection for an unchanged document, selection, marks and access policy. */
  function snapshot() {
    const state = editor.state.pm;
    if (!projected || !previous || projected.disabled === editor.isEditable ||
      previous.doc !== state.doc || !previous.selection.eq(state.selection) || previous.storedMarks !== state.storedMarks) {
      previous = state;
      projected = projectClassicTextPanel(editor);
    }
    return projected;
  }
  /** @param changed - Host subscriber. @returns Detach both native listeners when this panel is no longer active. */
  function subscribe(changed: () => void) {
    let last = snapshot();
    /** Ignore transaction metadata and duplicate notifications for the same selection. */
    function refresh(): void {
      const next = snapshot();
      if (last === next) return;
      last = next;
      changed();
    }
    editor.on("transaction",refresh);
    editor.on("update",refresh);
    return () => { editor.off("transaction",refresh); editor.off("update",refresh); };
  }
  /** @param key - Product-owned message key. @returns Copy in the active UI language. */
  function message(key: TextPanelMessage): string { return textPanelMessage(locale(),key); }
  return {editor,message,snapshot,subscribe,...classicTextCommands(editor)};
}
