import type { QuireTableBorders, QuireTableSource } from "@quirekit/layout";

/**
 * Turns the leading and trailing borders of a right-to-left table into physical ones. Word's left border belongs
 * to the first column, which such a table draws at the right edge; cell margins are physical and stay.
 *
 * @param source - Normalized right-to-left table whose left borders are still leading borders.
 * @returns Source with physical left and right borders.
 */
export function mirrorWordTableBorders(source: QuireTableSource): QuireTableSource {
  return {
    ...source,
    borders: mirrorBorders(source.borders),
    rows: source.rows.map(row => ({ ...row, borders: mirrorBorders(row.borders) })),
    semanticCells: source.semanticCells.map(cell => ({
      ...cell, borders: mirrorBorders(cell.borders), styleBorders: mirrorBorders(cell.styleBorders)
    }))
  };
}

/**
 * Swaps the two vertical outside borders.
 *
 * @param borders - Borders of one table, row or cell.
 * @returns Borders with left and right swapped, or the absent value as it was.
 */
function mirrorBorders<T extends QuireTableBorders | null | undefined>(borders: T): T {
  return borders == null ? borders : { ...borders, left: borders.right, right: borders.left };
}
