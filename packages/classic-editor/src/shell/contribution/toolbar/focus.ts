import type { ClassicEditorRenderContext } from "../../../types";
import { classicEditorOverlayOwnerAttribute } from "../../overlays/document-state";
import type { ClassicToolbarEditState } from "./types";

/** Longest popup close transition after which a trigger may still receive restored focus. */
const settleWindowMs = 1000;

/**
 * Like Word, returns typing to the document once a toolbar command completes.
 *
 * Popups restore focus to their trigger only after their close transition, so
 * focus landing back on the toolbar shortly afterwards is sent on again: to the
 * dialog, panel or open popup the command handed it to, else to the document.
 * Task tabs count as toolbar chrome because a pointer press on one keeps focus.
 *
 * @param context - Instance whose toolbar ran the command.
 */
export function returnClassicToolbarFocus(context: ClassicEditorRenderContext): void {
  const { editor } = context;
  // Headless hosts mount the toolbar without an editor view.
  if (editor?.view === undefined) return;
  const selection = editor.state.pm.selection;
  const ownerDocument = context.root.ownerDocument;
  /** @param target - Element now holding focus. @returns Whether it is toolbar chrome left behind by the command. */
  const leftBehind = (target: Element | null): boolean => target === null || target === ownerDocument.body
    || (context.root.contains(target) && target.closest("[role=toolbar], [role=tablist]") !== null)
    || target.closest(`[${classicEditorOverlayOwnerAttribute}]:not([data-state=open])`) !== null;
  /** Surface outside the document that the command handed focus to. */
  let destination: HTMLElement | null = null;
  const settle = (): void => {
    if (destination?.isConnected === true) destination.focus({ preventScroll: true });
    // Synchronous so a later handoff to a panel is not overtaken by a deferred focus command.
    else if (!editor.isDestroyed && !editor.view.hasFocus()) editor.view.focus();
  };
  /** @param event - Focus moving after the command. */
  const follow = (event: FocusEvent): void => {
    // A host can select the next range without a pointer or key event. The
    // previous popup no longer owns focus, even if its transition is running.
    if (editor.isDestroyed || !editor.state.pm.selection.eq(selection)) {
      stop();
      return;
    }
    if (leftBehind(event.target as Element | null)) settle();
    else destination = editor.view.hasFocus() ? null : event.target as HTMLElement;
  };
  const timer = setTimeout(() => stop(), settleWindowMs);
  /** Ends the settle window. */
  function stop(): void {
    clearTimeout(timer);
    ownerDocument.removeEventListener("focusin", follow, true);
    ownerDocument.removeEventListener("keydown", stop, true);
    ownerDocument.removeEventListener("pointerdown", stop, true);
  }
  ownerDocument.addEventListener("focusin", follow, true);
  // End the previous popup handoff before the next deliberate focus change.
  ownerDocument.addEventListener("keydown", stop, true);
  ownerDocument.addEventListener("pointerdown", stop, true);
  if (leftBehind(ownerDocument.activeElement)) settle();
}

/**
 * Records what a popup may change while it is open.
 * @param context - Instance owning the popup.
 * @returns Document, selection and pending marks at this moment, or undefined without an editor.
 */
export function captureClassicToolbarEditState(context: ClassicEditorRenderContext): ClassicToolbarEditState | undefined {
  const pm = context.editor?.state.pm;
  if (pm === undefined) return undefined;
  const { doc, selection, storedMarks } = pm;
  return { doc, selection, storedMarks };
}

/**
 * Returns typing to the document when a closing popup changed it.
 * A popup dismissed without an edit keeps its own focus return to the trigger.
 * @param context - Instance owning the popup.
 * @param opened - Edit state captured when the popup opened.
 */
export function returnClassicToolbarFocusAfterEdit(context: ClassicEditorRenderContext, opened: ClassicToolbarEditState | undefined): void {
  const pm = context.editor?.state.pm;
  if (pm === undefined || opened === undefined) return;
  const { doc, selection, storedMarks } = pm;
  if (doc !== opened.doc || !selection.eq(opened.selection) || storedMarks !== opened.storedMarks) returnClassicToolbarFocus(context);
}
