import type { Editor } from "@quirekit/core";
import { restoreBlockEditorFocus } from "../focus";
import type { BlockFontTarget } from "../state/types";
import { executeBlockToolbarAction } from "./actions";
import { setBlockFont } from "./fonts";

/**
 * @param editor - Current workspace.
 * @param source - Document and selection that opened the field.
 * @returns Whether the original selection can still accept a delayed commit.
 */
function current(editor: Editor, source: Editor["state"]["pm"] | null): boolean {
  if (!source || editor.isDestroyed || !editor.isEditable) return false;
  const state = editor.state.pm;
  return source.doc === state.doc && source.selection.eq(state.selection);
}

/**
 * @param editor - Active workspace.
 * @param source - Snapshot at disclosure, retained while the picker owns focus.
 * @param kind - Toolbar field identity.
 * @param target - Script family to change.
 * @param next - Value accepted by the public field or catalog.
 * @param execute - Configured toolbar dispatch for the selected block type.
 * @returns Whether the choice was accepted and the field can close.
 */
export function commitBlockField(editor: Editor, source: Editor["state"]["pm"] | null, kind: string,
  target: BlockFontTarget, next: string | number | null | undefined, execute: (value: string) => void): boolean {
  if (!current(editor,source) || next == null || next === "") return false;
  if (kind === "size") return typeof next === "number" && executeBlockToolbarAction(editor,"size:" + next);
  if (typeof next !== "string") return false;
  if (kind === "font") {
    if (!setBlockFont(editor,target,next === "font:default" ? "" : next.replace(/^font:/u,""))) return false;
    restoreBlockEditorFocus(editor);
  } else execute(next);
  return true;
}

/**
 * @param selected - Color projected from the active range.
 * @param background - Use the highlight default instead of the text default.
 * @returns The solid color offered by a repeat action, with no draft writes.
 */
export function blockPickerColor(selected: string | null, background: boolean): string {
  return selected || (background ? "#fef08a" : "#000000");
}

/**
 * @param editor - Active workspace.
 * @param source - Selection that opened the palette or pressed repeat.
 * @param background - Choose highlight instead of foreground formatting.
 * @param next - Confirmed color or null to remove the direct attribute.
 * @param recent - Previous successful choices in this palette.
 * @returns The new recent colors, or null on a stale selection or rejected operation.
 */
export function commitBlockColor(editor: Editor, source: Editor["state"]["pm"] | null,
  background: boolean, next: string | null, recent: string[]): string[] | null {
  if (!current(editor,source)) return null;
  const action = (background ? "background:" : "color:") + (next ?? "default");
  if (!executeBlockToolbarAction(editor,action,false)) return null;
  return next ? [next, ...recent.filter(color => color !== next)].slice(0,8) : recent;
}

/** @returns Independent local controls for one foreground or background picker. */
export function initialBlockPalette() {
  return { draft: null as string | null, recent: [] as string[] };
}

/**
 * Keep the palette open during precise input. Escape from the editor commits the
 * focused channel and returns to the swatches before the outer surface closes.
 * @param editor - Retained document.
 * @param background - Whether to edit highlight rather than text color.
 * @param publish - Adapter state, independent of document updates.
 * @returns Palette lifecycle and commit handlers.
 */
export function createBlockPalette(editor: Editor, background: boolean,
  publish: (state: ReturnType<typeof initialBlockPalette>) => void) {
  let source: Editor["state"]["pm"] | null = null;
  let state = initialBlockPalette();
  let expanded = false, applied = false;
  /** @param draft - Temporary picker value. @param recent - Accepted values in most-recent-first order. */
  function update(draft: string | null, recent = state.recent) {
    if (draft === state.draft && recent === state.recent) return;
    state = {draft, recent};
    publish(state);
  }
  /** @param open - Disclosure visibility; inner editor navigation does not release the palette. */
  function setOpen(open: boolean) {
    if (open === expanded) return;
    expanded = open;
    if (open) source = editor.state.pm;
    else {
      update(null);
      if (applied) restoreBlockEditorFocus(editor);
    }
    applied = false;
  }
  /** @param next - Confirmed value or removal of the attribute. */
  function commit(next: string | null) {
    const recent = commitBlockColor(editor, source, background, next, state.recent);
    update(null,recent ?? state.recent);
    if (!recent) return;
    source = editor.state.pm;
    if (expanded) applied = true;
    else restoreBlockEditorFocus(editor);
  }
  /** @param next - Value to apply directly to the current range. */
  function repeat(next: string) {
    source = editor.state.pm;
    commit(next);
  }
  return {setOpen, preview: (next: string) => update(next), commit, repeat};
}
