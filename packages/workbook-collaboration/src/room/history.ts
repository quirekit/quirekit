import { WorkbookError, workbookFillChanged, type WorkbookJournalEntry } from "@quirekit/workbook";
import type { WorkbookRoomHistory, WorkbookRoomRecord } from "./types";

/** @returns Per-author cursors rebuilt from the same append-only operation log as the workbook. */
export function createWorkbookRoomHistory() {
  const authors = new Map<string, { undo: { sequence: number; appliedAt: number }[]; redo: { sequence: number; reversedAt: number }[] }>();

  /** @param actor - Authenticated owner. @returns Its two cursors, initialized only for a committed edit. */
  function stacks(actor: string) {
    const existing = authors.get(actor);
    if (existing) return existing;
    const created = { undo: [], redo: [] };
    authors.set(actor, created);
    return authors.get(actor)!;
  }

  return {
    /** @param actor - Authenticated caller. @returns Cursors available at this head. */
    available(actor: string): WorkbookRoomHistory {
      const state = authors.get(actor);
      return { undo: Boolean(state?.undo.length), redo: Boolean(state?.redo.length) };
    },
    /** @param actor - Authenticated caller. @param kind - Its requested direction. @returns Original edit and conflict check starting point. */
    target(actor: string, kind: "undo" | "redo") {
      const state = authors.get(actor);
      if (kind === "redo") return state?.redo.at(-1);
      const applied = state?.undo.at(-1);
      return applied && { sequence: applied.sequence, reversedAt: applied.appliedAt };
    },
    /** @param saved - Durable record in the original order. */
    record(saved: WorkbookRoomRecord): void {
      const { sequence, actorId, original, fillHistory, entry: { kind, receipt } } = saved;
      if (fillHistory) {
        const state = stacks(actorId);
        if (state.undo.at(-1)?.sequence === fillHistory.previous) state.undo.pop();
        if (workbookFillChanged(fillHistory.draft)) {
          state.undo.push({ sequence, appliedAt: sequence });
          state.redo.length = 0;
        }
        return;
      }
      if (receipt.revision === receipt.baseRevision) return;
      // A restored checkpoint changes the coordinate meaning of every older author edit.
      if (kind === "commit" && saved.entry.checkpoint) authors.clear();
      const state = stacks(actorId);
      if (kind === "commit") {
        state.undo.push({ sequence, appliedAt: sequence });
        state.redo.length = 0;
      } else if (kind === "undo") {
        if (original === undefined || state.undo.at(-1)?.sequence !== original) throw historyMismatch();
        state.undo.pop();
        state.redo.push({ sequence: original, reversedAt: sequence });
      } else {
        if (original === undefined || state.redo.at(-1)?.sequence !== original) throw historyMismatch();
        state.redo.pop();
        state.undo.push({ sequence: original, appliedAt: sequence });
      }
    }
  };
}

/** @param record - Author undo target. @returns Its full edit even when the last mode change was a no-op. */
export function workbookRoomHistoryEntry({ entry, fillHistory }: WorkbookRoomRecord): WorkbookJournalEntry {
  if (!fillHistory) return entry;
  return { ...entry, draft: fillHistory.draft,
    receipt: { ...entry.receipt, baseRevision: fillHistory.baseRevision, changedCells: fillHistory.draft.changes.length } };
}

/** @returns Indicates a corrupt or incompatible persisted history cursor. */
function historyMismatch(): WorkbookError { return new WorkbookError("invalid-input", "The durable workbook history is inconsistent."); }
