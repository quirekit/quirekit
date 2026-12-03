import { WorkbookError } from "../model/error";
import { reverseWorkbookDraft } from "./journal/inverse";
import { workbookFillChanged } from "./structure/refill";
import type { WorkbookDraft, WorkbookReceipt, WorkbookRevisionEvent } from "./types";

/**
 * Tracks reversible committed local edits. Cursor changes only after their inverse is published.
 * @returns History operations used by the session's serialized writer.
 */
export function createWorkbookHistory() {
  const stacks: Record<"undo" | "redo", WorkbookDraft[]> = { undo: [], redo: [] };
  const receipts = new Map<string, { kind: "undo" | "redo"; value: WorkbookReceipt | null }>();
  let fill: { readonly draft: WorkbookDraft; readonly receipt: WorkbookReceipt } | undefined;
  /** Invalidates undo and redo targets after a whole-workbook checkpoint changes their coordinate meaning. */
  function reset(): void {
    fill = undefined;
    stacks.undo.length = 0;
    stacks.redo.length = 0;
  }
  return {
    reset,
    /** @returns Available directions for the committed history. */
    available() { return { undo: stacks.undo.length > 0, redo: stacks.redo.length > 0 }; },
    /** @param operationId - Operation identity. @returns Whether history already owns it. */
    has(operationId: string): boolean { return receipts.has(operationId); },
    /** @param draft - Successfully committed edit. @param receipt - Its published operation identity. */
    record(draft: WorkbookDraft, receipt: WorkbookReceipt): void {
      fill = draft.fill ? { draft, receipt } : undefined;
      if (receipt.revision === receipt.baseRevision) return;
      stacks.undo.push(draft);
      stacks.redo.length = 0;
    },
    /** @returns The most recent native fill, including replacements and initial no-ops. */
    lastFill() { return fill; },
    /** @param draft - Original-to-final fill. @param receipt - Latest publication in that action. */
    replaceFill(draft: WorkbookDraft, receipt: WorkbookReceipt): void {
      if (fill && stacks.undo.at(-1) === fill.draft) stacks.undo.pop();
      if (workbookFillChanged(draft)) {
        stacks.undo.push(draft);
        stacks.redo.length = 0;
      }
      fill = { draft, receipt };
    },
    /**
     * @param kind - Navigation within the undo stack.
     * @param operationId - Idempotency identity.
     * @param publish - Applies and records a patch before publishing it to observers.
     * @returns Canonical receipt, or null when no history action was available.
     */
    async move(
      kind: "undo" | "redo",
      operationId: string,
      publish: (draft: WorkbookDraft, record: (event: WorkbookRevisionEvent) => void) => Promise<WorkbookReceipt>
    ): Promise<WorkbookReceipt | null> {
      const previous = receipts.get(operationId);
      if (previous !== undefined) {
        if (previous.kind !== kind) throw new WorkbookError("operation-conflict", "This operation identity already belongs to a different history action.");
        return previous.value;
      }
      const from = stacks[kind];
      const to = stacks[kind === "undo" ? "redo" : "undo"];
      const draft = from.at(-1);
      receipts.set(operationId, { kind, value: null });
      if (draft === undefined) return null;
      try {
        return await publish(kind === "undo" ? reverseWorkbookDraft(draft) : draft, event => {
          fill = undefined;
          from.pop();
          to.push(draft);
          receipts.set(operationId, { kind, value: event.receipt });
        });
      } catch (error) {
        receipts.delete(operationId);
        throw error;
      }
    },
    /** @param operationId - History operation. @returns A receipt if it changed the workbook. */
    receipt(operationId: string): WorkbookReceipt | undefined { return receipts.get(operationId)?.value ?? undefined; },
    /** Releases local history and its inverse patches. */
    clear(): void {
      reset();
      receipts.clear();
    }
  };
}
