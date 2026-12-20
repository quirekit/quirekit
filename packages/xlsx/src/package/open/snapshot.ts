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
    if (input.kind === "formula" && input.savedCalculation) {
      Object.freeze(input.savedCalculation.result);
      Object.freeze(input.savedCalculation);
    }
    Object.freeze(input);
    Object.freeze(cell);
  }
  return Object.freeze(cells);
}

/** @param snapshot - Source-owned import at its original revision.
 * @param shared - Whether this consumer can reuse immutable source cells and raster assets.
 * @returns An independent projection with detached metadata and the requested input ownership. */
export function projectXlsxSnapshot(snapshot: WorkbookSnapshot, shared = false): WorkbookSnapshot {
  if (!shared) return structuredClone(snapshot);
  // Imported assets are frozen by the workbook codec. Keep their validated headers and avoid copying base64 payloads.
  const { imageAssets, ...content } = snapshot;
  const metadata = structuredClone({
    ...content, sheets: snapshot.sheets.map(({ cells, ...worksheet }) => worksheet)
  });
  return {
    ...metadata,
    ...(imageAssets && { imageAssets: [...imageAssets] }),
    sheets: metadata.sheets.map((worksheet, index) => ({ ...worksheet, cells: sealCells(snapshot.sheets[index]!.cells) }))
  };
}
