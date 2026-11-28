import { resolveQuireTableBorderAllowance } from "../border/occupancy/allowance";
import type { QuireTableBreakSpace, QuireTableGeometrySnapshot, QuireTableSource } from "../types";
import type { QuireTableBreakReserve } from "./types";

/**
 * Resolves the break-line space of every row from the table source.
 *
 * @param source - Normalized table source with collapsed borders.
 * @returns Reserved, top and bottom break space per source row.
 */
export function resolveQuireTableBreakSpace(source: QuireTableSource): QuireTableBreakSpace {
  const allowance = resolveQuireTableBorderAllowance(source);
  return { rowTop: allowance.rowTop, top: allowance.breakTop, bottom: allowance.breakBottom };
}

/**
 * Resolves the space one page part of a row needs where the table breaks between pages, as Word does: the line at
 * the break hangs below the part and must fit on its page, and a page starting with the part opens with the line
 * above its content. A part opening a row already holds the line to the previous row, so only the difference is
 * added there; a repeated header row opens the page with the table's own top instead.
 *
 * @param table - Table geometry carrying break space.
 * @param rowIndex - Source row of the part.
 * @param part - Whether the part opens its row, closes the table, and follows a repeated header on a new page.
 * @returns Space above and below the part; zero without break space.
 */
export function resolveQuireTableBreakReserve(
  table: Pick<QuireTableGeometrySnapshot, "breakSpace"> | undefined,
  rowIndex: number,
  part: { readonly opensRow: boolean; readonly closesTable: boolean; readonly repeatedHeader: boolean }
): QuireTableBreakReserve {
  const space = table?.breakSpace;
  if (space === undefined) return { lead: 0, trailing: 0 };
  const top = space.top[rowIndex] ?? 0;
  return {
    lead: part.repeatedHeader ? 0 : Math.max(0, part.opensRow ? top - (space.rowTop[rowIndex] ?? 0) : top),
    trailing: part.closesTable ? 0 : space.bottom[rowIndex] ?? 0
  };
}
