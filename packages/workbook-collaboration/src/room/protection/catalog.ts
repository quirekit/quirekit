import { formatWorkbookRange, mapWorkbookRange, WorkbookError, type WorkbookAxisSplice, type WorkbookRange } from "@quirekit/workbook";
import { workbookRoomBytes } from "../log";
import { indexWorkbookRoomProtection, isWorkbookRoomWorksheetProtection } from "./permission";
import type { WorkbookRoomProtectedRange, WorkbookRoomProtection, WorkbookRoomProtectionAction, WorkbookRoomProtectionChange } from "./types";

const maximumProtectedRanges = 128;
const protectionByteLimit = 32 * 1024;

/** @returns Room policy restored from the same serialized log as workbook revisions. */
export function createWorkbookRoomProtection() {
  const ranges = new Map<string, WorkbookRange>();
  let entries: readonly WorkbookRoomProtectedRange[] = Object.freeze([]);
  let overlaps = indexWorkbookRoomProtection(entries);
  let sequence = 0;
  let bytes = 2;

  /** @param changes - Proposed differences. @returns Encoded policy size within the room's sync envelope. */
  function checkLimit(changes: readonly WorkbookRoomProtectionChange[]): number {
    let count = ranges.size;
    let size = bytes;
    for (const { id, before, after } of changes) {
      count += Number(after !== null) - Number(before !== null);
      if (before) size -= workbookRoomBytes({ id, range: before }) + 1;
      if (after) size += workbookRoomBytes({ id, range: after }) + 1;
    }
    if (count > maximumProtectedRanges || size > protectionByteLimit) {
      throw new WorkbookError("resource-limit", "区域保护数量已达上限，请移除不再使用的保护。");
    }
    return size;
  }

  return {
    /** @param canManage - Current verified grant. @returns Immutable policy at the confirmed room head. */
    state(canManage: boolean): WorkbookRoomProtection { return { sequence, canManage, supportsWholeWorksheet: true, ranges: entries }; },
    /** @param scopes - Actual write ranges in this revision. @returns Whether any intersects a protected area. */
    overlaps: (scopes: readonly WorkbookRange[]) => overlaps(scopes),
    /** @param action - Explicit management action. @param id - Fresh trusted identity for an added range.
     * @param check - Checks write permission and the target worksheet for this action. @returns The verified policy changes. */
    plan(action: WorkbookRoomProtectionAction, id: string, check: (range: WorkbookRange, adding: boolean) => void): readonly WorkbookRoomProtectionChange[] {
      if (action.kind === "remove") {
        const range = ranges.get(action.id);
        if (!range) throw new WorkbookError("invalid-input", "找不到此保护区域。");
        check(range, false);
        return [{ id: action.id, before: range, after: null }];
      }
      const { sheetId, startRow, endRow, startColumn, endColumn } = action.range;
      const range = { sheetId, startRow, endRow, startColumn, endColumn };
      check(range, true);
      if (entries.some(entry => sameRange(entry.range, range))) return [];
      const changes = [{ id, before: null, after: range }];
      checkLimit(changes);
      return changes;
    },
    /** @param steps - Published axis changes in their actual direction.
     * @param undone - Exact policy effects of the latest application of the edit being undone.
     * @returns Detached patch preserving intervening independently created and removed protections. */
    relocate(steps: readonly WorkbookAxisSplice[], undone: readonly WorkbookRoomProtectionChange[]): readonly WorkbookRoomProtectionChange[] {
      if (!steps.length || ranges.size === 0 && undone.length === 0) return [];
      const exact = new Map(undone.map(change => [change.id, change]));
      const changes: WorkbookRoomProtectionChange[] = [];
      for (const [id, range] of ranges) {
        const undo = exact.get(id);
        let next: WorkbookRange | null = range;
        if (undo && sameRange(range, undo.after)) next = undo.before;
        // Whole-sheet rules cover every logical coordinate, including positions introduced by a splice.
        else if (!isWorkbookRoomWorksheetProtection(range)) {
          for (const step of steps) if (next) next = mapWorkbookRange(next, step);
        }
        if (!sameRange(range, next)) changes.push({ id, before: range, after: next });
      }
      // A deleted rectangle cannot be inferred from the inverse insertion's current coordinates.
      for (const effect of undone) {
        if (!effect.after && effect.before && !ranges.has(effect.id)) changes.push({ id: effect.id, before: null, after: effect.before });
      }
      checkLimit(changes);
      return changes;
    },
    /** @param next - Durable sequence. @param changes - Confirmed exact protection changes. */
    record(next: number, changes?: readonly WorkbookRoomProtectionChange[]): void {
      if (!changes?.length) return;
      const size = checkLimit(changes);
      for (const change of changes) {
        if (!sameRange(ranges.get(change.id) ?? null, change.before)) throw new WorkbookError("invalid-input", "The durable protection log has an invalid predecessor.");
        if (change.after) {
          formatWorkbookRange(change.after);
          ranges.set(change.id, Object.freeze({ ...change.after }));
        } else ranges.delete(change.id);
      }
      sequence = next;
      bytes = size;
      entries = Object.freeze([...ranges].map(([id, range]) => Object.freeze({ id, range })));
      overlaps = indexWorkbookRoomProtection(entries);
    }
  };
}

/** @param left - Current policy bounds. @param right - Comparison bounds. @returns Equality in the same worksheet coordinates. */
function sameRange(left: WorkbookRange | null, right: WorkbookRange | null): boolean {
  return left === right || Boolean(left && right && left.sheetId === right.sheetId && left.startRow === right.startRow
    && left.endRow === right.endRow && left.startColumn === right.startColumn && left.endColumn === right.endColumn);
}
