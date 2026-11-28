import type { CommandProps, QuireEditor } from "@quirekit/core";
import { closeHistory } from "@quirekit/pm";

/**
 * Applies a percentage or restores inheritance through the editor's protection filters.
 *
 * @param editor - Active editor.
 * @param value - Integer percentage or null.
 * @param dryRun - Admission-only invocation.
 *
 * @returns Whether the complete edit is accepted.
 */
export function applyTextScale(editor: QuireEditor, value: number | null, dryRun = false): boolean {
  return applyTextStyleValue(editor, "setTextScale", "unsetTextScale", value, dryRun);
}

/**
 * Raises or lowers the selection in points, or restores inheritance, through the editor's protection filters.
 *
 * @param editor - Active editor.
 * @param value - Signed offset in points, or null.
 * @param dryRun - Admission-only invocation.
 *
 * @returns Whether the complete edit is accepted.
 */
export function applyTextPosition(editor: QuireEditor, value: number | null, dryRun = false): boolean {
  return applyTextStyleValue(editor, "setTextPosition", "unsetTextPosition", value, dryRun);
}

/**
 * Applies one numeric textStyle value as an independent undo step.
 *
 * @param editor - Active editor.
 * @param set - Command setting the value.
 * @param unset - Command restoring inheritance.
 * @param value - Value, or null to restore inheritance.
 * @param dryRun - Admission-only invocation.
 *
 * @returns Whether the complete edit is accepted.
 */
function applyTextStyleValue(editor: QuireEditor, set: "setTextScale" | "setTextPosition",
  unset: "unsetTextScale" | "unsetTextPosition", value: number | null, dryRun: boolean): boolean {
  if (!editor.isEditable || typeof editor.commands[set] !== "function") return false;
  const chain = (dryRun ? editor.can().chain() : editor.chain()).command(
    /**
     * Starts an independent undo boundary for this panel edit.
     * @param props - Root transaction.
     * @returns Whether the chain may continue.
     */
    (props: CommandProps) => { closeHistory(props.tr); return true; }
  );
  const edit = value === null ? chain[unset]() : chain[set](value);
  return edit.command(
    /**
     * Validates the complete edit against the document's edit policies.
     * @param props - Candidate transaction.
     * @returns Whether all edit policies permit it.
     */
    (props: CommandProps) => {
      const allowed = editor.state.pm.filterTransaction(props.tr);
      if (!allowed) props.tr.setMeta("preventDispatch", true);
      return allowed;
    }
  ).run();
}
