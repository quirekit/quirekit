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
      if (next.sequence === current?.sequence) {
        if (next.canManage !== current.canManage) current = Object.freeze({ ...current, canManage: next.canManage });
        return;
      }
      const ranges = Object.freeze(next.ranges.map(rule => Object.freeze({ id: rule.id, range: Object.freeze({ ...rule.range }) })));
      overlaps = indexWorkbookRoomProtection(ranges);
      current = Object.freeze({ sequence: next.sequence, canManage: next.canManage, ranges });
    }
  };
}
