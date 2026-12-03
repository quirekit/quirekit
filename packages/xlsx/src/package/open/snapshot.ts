import type { WorkbookSnapshot, WorkbookStoredCell } from "@quirekit/workbook";

/** @param cells - Parsed data owned exclusively by the native reader.
 * @returns The same coordinates and deeply frozen cell inputs. */
function sealCells(cells: readonly WorkbookStoredCell[]): readonly WorkbookStoredCell[] {
  for (const cell of cells) {
    const { input } = cell;
    if (input.kind === "value" && input.textRuns) {
      for (const run of input.textRuns) {
        Object.freeze(run.style);
        Object.freeze(run);
      }
      Object.freeze(input.textRuns);
    }
    if (input.kind === "formula" && input.externalResult) Object.freeze(input.externalResult);
    Object.freeze(input);
    Object.freeze(cell);
  }
  return Object.freeze(cells);
}

/** @param snapshot - Source-owned import at its original revision.
 * @param shared - Whether this consumer can reuse immutable source cells.
 * @returns An independent projection with detached metadata and the requested cell ownership. */
export function projectXlsxSnapshot(snapshot: WorkbookSnapshot, shared = false): WorkbookSnapshot {
  if (!shared) return structuredClone(snapshot);
  const metadata = structuredClone({
    ...snapshot, sheets: snapshot.sheets.map(({ cells, ...worksheet }) => worksheet)
  });
  return {
    ...metadata,
    sheets: metadata.sheets.map((worksheet, index) => ({ ...worksheet, cells: sealCells(snapshot.sheets[index]!.cells) }))
  };
}
