import { classicClipboardRows, canRunClassicClipboard } from "./rows";
import type {
  ClassicEditorActionContextMenuItemContribution,
  ClassicEditorActionDefinition
} from "@classic/types";
import { runClassicEditorClipboardOperation } from "./run";
import type { ClassicEditorClipboardOperation, ClipboardRow } from "./types";

/**
 * Creates the typed action for one clipboard row.
 *
 * @param row - Clipboard row facts.
 * @returns Action shared by every surface that offers the operation.
 */
function createAction(row: ClipboardRow): ClassicEditorActionDefinition {
  return {
    id: `clipboard.${row.operation}`,
    label: row.label,
    icon: row.icon,
    group: "clipboard",
    order: 0,
    canExecute: ({ editor }) => canRunClassicClipboard(editor, row),
    run: context => runClassicEditorClipboardOperation(context, row.operation)
  };
}

/** Typed clipboard actions keyed by operation. */
export const classicEditorClipboardActions: Readonly<Record<ClassicEditorClipboardOperation, ClassicEditorActionDefinition>> =
  Object.freeze(Object.fromEntries(classicClipboardRows.map(row => [row.operation, createAction(row)])) as Record<
    ClassicEditorClipboardOperation,
    ClassicEditorActionDefinition
  >);

/** Generic text context-menu rows; hidden whenever an object menu owns the target. */
export const classicEditorClipboardContextMenuItems: readonly ClassicEditorActionContextMenuItemContribution[] =
  Object.freeze(classicClipboardRows.map((row, index) => ({
    kind: "context-menu-item" as const,
    id: `context.clipboard.${row.operation}`,
    role: "fallback" as const,
    section: "clipboard",
    order: 100 + index,
    label: row.label,
    icon: row.icon,
    shortcut: row.shortcut,
    action: classicEditorClipboardActions[row.operation]
  })));
