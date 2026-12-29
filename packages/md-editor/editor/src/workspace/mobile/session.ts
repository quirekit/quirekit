import type { MsfeEditor, SourceAnchor } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../../types";
import { mobileSelectionActions, selectMobileRange } from "../../vue/mobile/ranges";
import { runToolbarAction } from "../../vue/toolbar/actions";
import { formattingRejected } from "../../vue/toolbar/availability";
import { editorInput } from "../view";

/** @param editor - Product document. @returns A shared document-scoped intent for the touch toolbar and its overflow. */
export function createMdMobileTools(editor: MsfeEditor) {
  let anchor: SourceAnchor | undefined;
  let scope = editor.documentScope;
  let changed = false;
  /** Discard the mapped selection, keeping the last return destination until the panel animation finishes. */
  function close(): void {
    anchor?.release();
    anchor = undefined;
  }
  /** Selection and formatting both change the range used by the next control in this panel. */
  function capture(): void {
    close();
    anchor = editor.captureAnchor(editor.state.selection.main);
  }
  /** Capture before a task transfers focus from the source. */
  function begin(): void {
    scope = editor.documentScope;
    changed = false;
    capture();
  }
  /** @returns Whether an exiting panel can still restore focus to this document. */
  function owns(): boolean { return !editor.scope.disposed && scope === editor.documentScope; }
  /** @param write - Whether this panel can write Markdown. @returns False after replacement or permission changes. */
  function allowed(write: boolean): boolean {
    return owns() && editor.mode !== "locked" && (!write || !editor.state.readOnly);
  }
  /** @param locale - Toolbar language. @returns Selection controls for the last mapped target. */
  function selection(locale: MdEditorLocale) {
    return mobileSelectionActions(editor, anchor?.target(), locale).map(action => ({
      value:action.value, label:action.label, text:action.label, disabled:!!action.disabled,
    }));
  }
  /** @param value - Selection action. */
  function select(value: string): void {
    const target = anchor?.target();
    if (!target || !allowed(false) || !selectMobileRange(editor, target, value)) return;
    changed = true;
    capture();
  }
  /** @param value - Formatting action. @param locale - User language. @returns Recoverable feedback after a refused operation. */
  function format(value: string, locale: MdEditorLocale): string {
    const target = anchor?.target();
    if (!target || !allowed(true)) return formattingRejected(locale);
    const previous = editor.revision;
    const rejected = runToolbarAction(editor, value, locale, target) === false;
    changed ||= editor.revision !== previous;
    capture();
    return rejected ? formattingRejected(locale) : "";
  }
  /** @param trigger - Task entry. @returns Input after an edit, otherwise the original trigger. */
  function finalFocus(trigger: HTMLElement | null): HTMLElement | null {
    return !owns() ? null : changed ? editorInput(editor) ?? trigger : trigger;
  }
  return { begin, close, owns, allowed, selection, select, format, finalFocus, target: () => anchor?.target() };
}
