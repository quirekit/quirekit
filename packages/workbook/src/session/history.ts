import type { WorkbookLocalEdit } from "./numbers/types";
import { WorkbookError } from "../model/error";
import { reverseWorkbookDraft } from "./journal/inverse";
import { workbookFillChanged } from "./structure/refill";
import type { WorkbookDraft, WorkbookReceipt, WorkbookRevisionEvent } from "./types";

/**
 * Tracks reversible committed local edits. Cursor changes only after their inverse is published.
 * @param initialRevision - Local save position before the first edit.
 * @returns History operations used by the session's serialized writer.
 */
export function createWorkbookHistory(initialRevision: number) {
  const stacks: Record<"undo" | "redo", { draft: WorkbookLocalEdit; revision: number }[]> = { undo: [], redo: [] };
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
    /** @returns Identity of the current local state, stable across undo/redo but distinct on a new branch. */
    position() { return stacks.undo.at(-1)?.revision ?? initialRevision; },
    /** @returns Available directions for the committed history. */
    available() { return { undo: stacks.undo.length > 0, redo: stacks.redo.length > 0 }; },
    /** @param operationId - Operation identity. @returns Whether history already owns it. */
    has(operationId: string): boolean { return receipts.has(operationId); },
    /** @param draft - Successfully committed edit. @param receipt - Its published operation identity. */
    record(draft: WorkbookLocalEdit, receipt: WorkbookReceipt): void {
      fill = !("numericRange" in draft) && draft.fill ? { draft, receipt } : undefined;
      if (receipt.revision === receipt.baseRevision) return;
      stacks.undo.push({ draft, revision: receipt.revision });
      stacks.redo.length = 0;
    },
    /** @returns Space held by numeric actions that would survive the next publication. */
    retainedNumberBytes(): number {
      return stacks.undo.reduce((sum, { draft }) => sum + ("numericRange" in draft ? draft.before.byteLength + draft.after.byteLength : 0), 0);
    },
    /** @returns The most recent native fill, including replacements and initial no-ops. */
    lastFill() { return fill; },
    /** @param draft - Original-to-final fill. @param receipt - Latest publication in that action. */
    replaceFill(draft: WorkbookDraft, receipt: WorkbookReceipt): void {
      // A replacement keeps the same undo depth. Only a change in the published result creates a new save position.
      const prior = fill && stacks.undo.at(-1)?.draft === fill.draft ? stacks.undo.pop() : undefined;
      if (workbookFillChanged(draft)) {
        const revision = prior && receipt.revision === receipt.baseRevision ? prior.revision : receipt.revision;
        stacks.undo.push({ draft, revision });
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
      publish: (draft: WorkbookLocalEdit, record: (event: WorkbookRevisionEvent) => void) => Promise<WorkbookReceipt>
    ): Promise<WorkbookReceipt | null> {
      const previous = receipts.get(operationId);
      if (previous !== undefined) {
        if (previous.kind !== kind) throw new WorkbookError("operation-conflict", "This operation identity already belongs to a different history action.");
        return previous.value;
      }
      const from = stacks[kind];
      const to = stacks[kind === "undo" ? "redo" : "undo"];
      const entry = from.at(-1);
      receipts.set(operationId, { kind, value: null });
      if (!entry) return null;
      const { draft } = entry;
      try {
        const next = kind === "redo" ? draft : "numericRange" in draft
          ? { ...draft, before: draft.after, after: draft.before } : reverseWorkbookDraft(draft);
        return await publish(next, event => {
          fill = undefined;
          from.pop();
          to.push(entry);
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
