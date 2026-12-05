import type { WorkbookRange } from "@quirekit/workbook";
import { deniedWorkbookProtection, indexWorkbookRoomProtection } from "../room/protection/permission";
import type { WorkbookRoomProtection } from "../room/protection/types";

/** @returns Current replica authorization with one range index per confirmed policy revision. */
export function createWorkbookProtectionReplica() {
  let current: WorkbookRoomProtection | undefined;
  let overlaps = indexWorkbookRoomProtection([]);

  return {
    get current() { return current; },
    /** @param scopes - Exact proposed writes. @returns True if current room protection permits the edit. */
    authorize(scopes: readonly WorkbookRange[]): true {
      if (current && !current.canManage && overlaps(scopes)) throw deniedWorkbookProtection();
      return true;
    },
    /** @param next - Policy supplied at the latest confirmed head, or omitted by an older host. */
    update(next: WorkbookRoomProtection | undefined): void {
      if (!next) {
        if (current) overlaps = indexWorkbookRoomProtection([]);
        current = undefined;
        return;
      }
      const { sequence, canManage } = next;
      const supportsWholeWorksheet = next.supportsWholeWorksheet === true;
      if (sequence === current?.sequence) {
        if (canManage !== current.canManage || supportsWholeWorksheet !== current.supportsWholeWorksheet) {
          current = Object.freeze({ ...current, canManage, supportsWholeWorksheet });
        }
        return;
      }
      const ranges = Object.freeze(next.ranges.map(rule => Object.freeze({ id: rule.id, range: Object.freeze({ ...rule.range }) })));
      overlaps = indexWorkbookRoomProtection(ranges);
      current = Object.freeze({ sequence, canManage, supportsWholeWorksheet, ranges });
    }
  };
}
