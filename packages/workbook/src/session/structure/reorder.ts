import { copyWorkbookCell } from "../../model/cell";
import { mapWorkbookPosition } from "../../structure/positions";
import type { WorkbookRangeOrder } from "../../structure/types";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftCell, WorkbookDraftSource } from "../types";

/** @param overlay - Ordered draft before the movement. @param rewrite - Relative formula translation port.
 * @param order - Exact positional mapping. @param cleared - Destination records whose inputs will be removed. */
export function reorderWorkbookDraftCells(
  overlay: ReturnType<typeof createWorkbookOverlay>, rewrite: WorkbookDraftSource["translate"],
  order: WorkbookRangeOrder, cleared?: ReadonlySet<number>
): void {
  const { sheetId, startRow, endRow, startColumn, endColumn, destinations } = order;
  const across = order.axis === "column";
  const first = across ? startColumn : startRow;
  const lanes = across ? { start: startRow, end: endRow } : { start: startColumn, end: endColumn };
  const updates: WorkbookDraftCell[] = [];
  // Source and destination slots overlap in a permutation. Collect changes before altering the overlay.
  for (const [offset, destination] of destinations.entries()) {
    const from = first + offset;
    const clear = cleared?.has(destination) === true;
    if (!clear && from === destination) continue;
    for (let lane = lanes.start; lane <= lanes.end; lane++) {
      const address = { sheetId, row: across ? lane : from, column: across ? from : lane };
      const next = mapWorkbookPosition(address, order)!;
      const cell = overlay.get(address);
      const input = clear ? null : cell.input?.kind === "formula" ? copyWorkbookCell({
        kind: "formula", formula: rewrite(cell.input.formula, next.row - address.row, next.column - address.column)
      }) : cell.input;
      updates.push({ address: next, input, format: cell.format, hyperlink: clear ? null : cell.hyperlink });
    }
  }
  for (const update of updates) overlay.set(update);
}
