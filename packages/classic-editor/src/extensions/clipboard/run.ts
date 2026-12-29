import type { ClassicEditorRenderContext } from "@classic/types";
import type { ClassicEditorClipboardOperation } from "./types";
import { reportClassicEditorClipboardBlocked } from "./feedback";
import { runClassicClipboard } from "./transfer";

/**
 * Runs one clipboard operation from a product menu through the editor's own
 * clipboard events, so routing for tables, fields, protected ranges and stories
 * stays identical to keyboard shortcuts.
 *
 * @param context - Mounted product context.
 * @param operation - Clipboard operation to run.
 * @returns Whether the operation completed.
 */
export async function runClassicEditorClipboardOperation(
  context: ClassicEditorRenderContext,
  operation: ClassicEditorClipboardOperation
): Promise<boolean> {
  return runClassicClipboard(context, operation, () => reportClassicEditorClipboardBlocked(context, operation));
}
