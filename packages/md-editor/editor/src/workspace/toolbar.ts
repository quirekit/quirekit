import type { QuireKitChoiceSubmitRequest } from "@quirekit/ui";
import type { MdToolbarContext } from "../vue/toolbar/types";
import { mdEditorMessages } from "../vue/messages";
import type { QuireKitToolbarEntry } from "@quirekit/ui";

/**
 * Toolbar entries are plain data, so a rebuilt list that describes the same controls need not re-render them.
 * @param left - Previous value.
 * @param right - Rebuilt value.
 * @returns Whether both describe identical controls; functions compare by identity.
 */
export function sameToolbarItems(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object" || Array.isArray(left) !== Array.isArray(right)) return false;
  const leftKeys = Object.keys(left), rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length && leftKeys.every(key => sameToolbarItems((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]));
}

/**
 * Keep primary tasks ahead of the public Toolbar's trailing-group collapse.
 * @param entries - Original controls and execution identities.
 * @returns The same entries, with File, history, style and insertion first.
 */
export function compactToolbarItems(entries: readonly QuireKitToolbarEntry[]): readonly QuireKitToolbarEntry[] {
  const primary = ["files", "history", "heading", "insert"];
  return [...primary.flatMap(value => entries.filter(entry => entry.value === value)),
    ...entries.filter(entry => !primary.includes(entry.value))];
}

/** @param item - Active style field. @returns Heading names with the same key chords on both hosts. */
export function mdHeadingItems(item: QuireKitToolbarEntry) {
  return (item.items ?? []).map(entry => ({ value: entry.value, label: entry.label,
    ...(entry.shortcut ? { shortcut: typeof entry.shortcut === "string" ? [entry.shortcut] : entry.shortcut } : {}) }));
}

/**
 * @param scope - Toolbar field that captured the mapped source intent before transferring focus.
 * @param request - Cancellable selection from the public choice picker.
 */
export function commitMdHeading(scope: { context:unknown; disabled:boolean; item:QuireKitToolbarEntry; execute:(payload:string) => void }, request:QuireKitChoiceSubmitRequest): void {
  const context = scope.context as MdToolbarContext;
  const value = request.value[0];
  if (request.signal.aborted || scope.disabled || !context.anchor?.target() || value === undefined ||
      !mdHeadingItems(scope.item).some(item => item.value === value)) {
    throw new Error(mdEditorMessages[context.locale].conflict);
  }
  scope.execute(value);
  if (!context.editor.lastCommandResult?.ok) throw new Error(mdEditorMessages[context.locale].rejected);
}
