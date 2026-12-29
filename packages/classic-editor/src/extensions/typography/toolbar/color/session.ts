import type { ClassicEditorColorTarget } from "../../types";
import { resolveClassicColorToolbarTarget } from "./targets";
import type { ClassicColorToolbarEditor } from "./types";

/**
 * @param locale - Current interface language.
 * @param label - Localized color name, also used by the repeat button.
 * @returns The disclosure name shared by the toolbar and assistive technology.
 */
export function classicColorDisclosureLabel(locale: "zh-CN" | "en", label: string): string {
  return locale === "zh-CN" ? "选择" + label : "Choose " + label.toLowerCase();
}

let colorEditCount = 0;

/**
 * Keep the last explicit choice across selections. Each editor owns independent
 * slots, and only accepted document commands advance the remembered choice.
 * @param editor - Initial selection, also the owner of the command target.
 * @param target - Text color, background or named Word highlighter.
 * @returns The palette and operations consumed by either framework.
 */
export function createClassicColorSession(editor: ClassicColorToolbarEditor, target: ClassicEditorColorTarget) {
  const slot = resolveClassicColorToolbarTarget(target);
  const initial = slot.read(editor);
  const palette = { showMore: slot.showMore, ...(slot.colors && { colors: slot.colors }) };
  let snapshot = { color: initial ?? slot.fallbackColor, reset: initial === null && !slot.startsWithFallback, recent: [] as string[] };
  let pending: string | null = null;
  // Every preview until the edit finishes shares one undo group, so a drag undoes in one step.
  let group: string | null = null;

  /** @param value - Opaque RGB from either a swatch or the precise editor.
   * @returns Whether the selection or brush accepted this choice.
   */
  function preview(value: string): boolean {
    if (editor.isDestroyed || !editor.isEditable || !/^#[0-9A-F]{6}$/iu.test(value)) return false;
    const color = value.toUpperCase();
    // The first mark of a mixed range cannot stand in for all the selected text.
    group ??= `classic-color-${target}-${++colorEditCount}`;
    if (!slot.apply(editor, color, group)) return false;
    pending = color;
    snapshot = { ...snapshot, color, reset: false };
    return true;
  }

  /** Retain a precise edit on close without replaying the command. */
  function finish(): void {
    group = null;
    if (pending === null) return;
    const recent = [pending, ...snapshot.recent.filter(color => color !== pending)].slice(0, 8);
    pending = null;
    snapshot = { ...snapshot, recent };
  }

  /** @param value - A final color or explicit clear.
   * @returns Whether the requested operation was accepted.
   */
  function commit(value: string | null): boolean {
    if (value === null) {
      if (editor.isDestroyed || !editor.isEditable || !slot.clear(editor)) return false;
      pending = null;
      group = null;
      snapshot = { ...snapshot, reset: true };
      return true;
    }
    if (!preview(value)) return false;
    finish();
    return true;
  }

  /** @returns Whether the repeat action applied a color or stopped an armed pen. */
  function repeat(): boolean {
    if (editor.isDestroyed || !editor.isEditable) return false;
    if (slot.pen?.isActive(editor)) return slot.pen.stop(editor);
    return commit(snapshot.reset ? null : snapshot.color);
  }

  return { slot, palette, preview, commit, finish, repeat,
    /** @returns The immutable current button presentation. */
    get current() { return snapshot; }
  };
}
