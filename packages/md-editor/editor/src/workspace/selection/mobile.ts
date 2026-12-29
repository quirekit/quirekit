import { EditorSelection } from "@quirekit/cm-state";
import { EditorView } from "@quirekit/cm-view";
import { sourceInputHasFocus, readSourcePresentation, type MsfeEditor } from "@quirekit/msfe-core";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { MdEditorLocale } from "../../types";
import { mobileSelectionActionsVisible, selectionActionsEffect } from "../../presentation/mobile/actions";
import { mdEditorMessages } from "../../vue/messages";
import { readMdSelection, selectionActionOf, withSelectionActions } from "./actions";
import type { MdSelectionAction } from "./types";

/**
 * @param editor - Active document owner.
 * @param enabled - Interaction policy for the current toolbar or modal.
 * @param publish - CSS client position for the accepted native selection.
 * @returns State invalidation and teardown, sharing the same geometry rules on both hosts.
 */
export function bindMobileSelection(editor: MsfeEditor, enabled: () => boolean,
  publish: (position: {left:string;top:string} | null) => void) {
  let interacting = false;
  const element = editor.element, doc = element.ownerDocument, win = doc.defaultView!;
  let frame = 0;
  /** Uses only two mounted native endpoints; no text or syntax tree scan. */
  function measure(): void {
    frame = 0;
    const view = EditorView.findFromDOM(element), range = editor.state.selection.main;
    if (!enabled() || !view || !mobileSelectionActionsVisible(view.state) || range.empty || interacting || view.composing || readSourcePresentation(view.state).composing
      || !sourceInputHasFocus(view) && !view.dom.hasAttribute("data-md-mobile-selection")) { publish(null); return; }
    const visual = win.visualViewport, top = visual?.offsetTop ?? 0, bottom = top + (visual?.height ?? win.innerHeight);
    const endpoints = [range.from, range.to].filter(pos => view.visibleRanges.some(value => pos >= value.from && pos <= value.to))
      .map(pos => view.coordsAtPos(pos)).filter(rect => !!rect && rect.bottom > top + 48 && rect.top < bottom - 64);
    const rect = endpoints[0];
    publish(rect ? { left: `${rect.left}px`, top: `${rect.top}px` } : null);
  }
  /** Coalesces actual selection, focus and viewport events in the owner's realm. */
  function schedule(): void { if (!frame) frame = win.requestAnimationFrame(measure); }
  /** Hide during native selection and handle gestures, including accepted long holds. */
  function start(): void { interacting = true; publish(null); }
  /** Show only the latest accepted selection after pointer/touch release. */
  function end(): void { interacting = false; schedule(); }
  /** @param event - Native menu intent for this instance's resting text selection. */
  function contextMenu(event: MouseEvent): void {
    if (!enabled() || editor.state.selection.main.empty) return;
    const target = event.target, view = EditorView.findFromDOM(element);
    if (!(target instanceof win.Element) || !view || !sourceInputHasFocus(view) || view.composing || view.compositionStarted || readSourcePresentation(view.state).composing || !view.contentDOM.contains(target)
      || target.closest("button, input, textarea, select, a[href], [role=button], .msfe-node-view, .msfe-component-view, [data-qk-not-prose]")) return;
    // Gesture cancellation ends at release; the custom action owner still owns
    // this range afterward. Suppress the menu without changing its native selection.
    event.preventDefault(); event.stopPropagation();
  }
  element.addEventListener("pointerdown", start, { capture: true }); element.addEventListener("touchstart", start, { capture: true, passive: true });
  element.addEventListener("contextmenu", contextMenu, true);
  doc.addEventListener("pointerup", end); doc.addEventListener("pointercancel", end); doc.addEventListener("touchend", end); doc.addEventListener("touchcancel", end);
  element.addEventListener("focusin", schedule); element.addEventListener("focusout", schedule); element.addEventListener("compositionstart", schedule); element.addEventListener("compositionend", schedule);
  doc.addEventListener("scroll", schedule, { capture: true, passive: true }); win.addEventListener("resize", schedule); win.visualViewport?.addEventListener("resize", schedule); win.visualViewport?.addEventListener("scroll", schedule);
  schedule();
  /** Release the owner document's listeners before remounting or switching to a desktop toolbar. */
  function dispose(): void {
    if (frame) win.cancelAnimationFrame(frame);
    element.removeEventListener("pointerdown", start, true); element.removeEventListener("touchstart", start, true);
    element.removeEventListener("contextmenu", contextMenu, true);
    doc.removeEventListener("pointerup", end); doc.removeEventListener("pointercancel", end); doc.removeEventListener("touchend", end); doc.removeEventListener("touchcancel", end);
    element.removeEventListener("focusin", schedule); element.removeEventListener("focusout", schedule); element.removeEventListener("compositionstart", schedule); element.removeEventListener("compositionend", schedule);
    doc.removeEventListener("scroll", schedule, true); win.removeEventListener("resize", schedule); win.visualViewport?.removeEventListener("resize", schedule); win.visualViewport?.removeEventListener("scroll", schedule);
  }
  return { schedule, dispose };
}

/**
 * @param owner - Actual source editor.
 * @param locale - Product language.
 * @param commentable - Comment provider is writable.
 * @param actions - Additional host commands in declared order.
 * @returns Clipboard, selection, comment and host commands for this source.
 */
export function mobileClipboardTools(owner: MsfeEditor, locale: MdEditorLocale, commentable: boolean,
  actions?: readonly MdSelectionAction[]): readonly QuireKitToolbarEntry[] {
  const text = mdEditorMessages[locale];
  const { copy, cut, paste, selectAll } = text, readonly = owner.state.readOnly || owner.mode === "locked";
  return [
    { value: "copy", label: copy, text: copy },
    { value: "cut", label: cut, text: cut, disabled: readonly },
    { value: "paste", label: paste, text: paste, disabled: readonly },
    { value: "all", label: selectAll, text: selectAll },
    ...(commentable ? [{ value: "comment", label: text.addComment, text: text.addComment }] : []),
    ...withSelectionActions([], actions).map(entry => ({ value: entry.value, label: entry.label, text: entry.label }))
  ];
}

/** @param editor - Current source owner. */
export function dismissMobileSelection(editor: MsfeEditor): void {
  if (!editor.state.selection.main.empty && mobileSelectionActionsVisible(editor.state)) {
    editor.updateViewState({ effects:[selectionActionsEffect.of(false)] });
  }
}

/**
 * Dispatch without changing the native input owner. Only host commands read the selected text.
 * @param editor - Current source owner.
 * @param value - User-requested action.
 * @param actions - Host extension commands.
 * @param comment - Opens a comment draft.
 * @param clipboard - Single outstanding clipboard request.
 */
export function runMobileSelection(editor: MsfeEditor, value: string, actions: readonly MdSelectionAction[] | undefined,
  comment: () => void, clipboard: (action:string) => Promise<void>): void {
  const view = EditorView.findFromDOM(editor.element);
  if (!view || editor.state.selection.main.empty || view.composing || readSourcePresentation(editor.state).composing) return;
  const action = selectionActionOf(value, actions);
  if (action) action.run(readMdSelection(editor.state));
  else if (value === "comment") comment();
  else if (value === "all") {
    editor.updateViewState({selection: EditorSelection.single(0, editor.state.doc.length), effects: [selectionActionsEffect.of(false)]});
  } else void clipboard(value);
}

/** @param locale - Product language. @param error - Clipboard outcome. @returns Current accessible message, if any. */
export function mobileClipboardMessage(locale: MdEditorLocale, error: "" | "failed" | "empty"): string {
  const text = mdEditorMessages[locale];
  return error === "empty" ? text.clipboardEmpty : error ? text.clipboardFailed : "";
}

/** A caller may change the clipboard implementation without changing the selection surface. */
export const mobileClipboardStatusClass = "m-0 mt-qk-inline-tight rounded-qk-control bg-qk-surface-overlay p-qk-inline qk-type-helper text-qk-text-secondary";
