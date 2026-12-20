import { workbookFillSeries } from "../../data/fill/series";
import type { WorkbookFillLayout, WorkbookFillOptions } from "../../data/fill/types";
import { copyWorkbookCell, sameWorkbookInputValue } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress } from "../../model/types";
import { copyWorkbookCellFormat, resolveWorkbookCellFormat, sourceWorkbookStyleId } from "../../presentation/format";
import { sameWorkbookHyperlink } from "../../presentation/hyperlink/model";
import type { WorkbookAppearance } from "../../presentation/types";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftSource } from "../types";
import { replaceWorkbookTableFormat } from "./assembly/format";

/** @param overlay - Current draft, including any preceding edits.
 * @param authority - Workbook formula and access ports. @param appearance - Base styles at current coordinates.
 * @param layout - Visible physical coordinates and exact writes. @param options - Requested fill behavior.
 * @returns Whether the action changed any cell inputs and requires updated calculation. */
export function applyWorkbookFill(overlay: ReturnType<typeof createWorkbookOverlay>, authority: WorkbookDraftSource,
  appearance: WorkbookAppearance | undefined, layout: WorkbookFillLayout, options: WorkbookFillOptions): boolean {
  const { source, vertical, outputs, lanes, writes } = layout;
  authority.authorize(writes);
  const coordinate = vertical ? "row" : "column";
  const forward = options.direction === "down" || options.direction === "right";
  let changed = false;

  /** @param position - Coordinate along this fill. @param lane - Perpendicular coordinate. @returns A worksheet point. */
  function address(position: number, lane: number): WorkbookAddress {
    return { sheetId: source.sheetId, row: vertical ? position : lane, column: vertical ? lane : position };
  }

  /** @param point - Current cell coordinates. @returns Its retained XLSX style before authored overrides. */
  function inherited(point: WorkbookAddress) {
    return appearance?.styles[sourceWorkbookStyleId(appearance, point)] ?? appearance?.normal;
  }

  for (const lane of lanes) {
    const samples = layout.samples.map(index => overlay.get(address(index, lane)));
    const styles = options.mode === "withoutFormat" ? [] : samples.map(cell =>
      copyWorkbookCellFormat(resolveWorkbookCellFormat(inherited(cell.address), cell.format)));
    const series = options.mode === "series" || options.mode === "withoutFormat"
      ? workbookFillSeries(samples.map(cell => cell.input)) : undefined;
    // Advance series by visible steps. Formula deltas below use physical coordinates of the actual sample.
    for (const [offset, index] of outputs.entries()) {
      const position = forward ? samples.length + offset : offset - outputs.length;
      const sampleIndex = (position % samples.length + samples.length) % samples.length;
      const sample = samples[sampleIndex]!;
      const cell = overlay.get(address(index, lane));
      let { input, hyperlink, format } = cell;
      if (options.mode !== "formats") {
        input = series ? { kind: "value", value: series(position) } : sample.input;
        hyperlink = sample.hyperlink;
        if (options.mode === "withoutFormat" && input?.kind === "value" && typeof input.value === "string") {
          input = cell.input?.kind === "value" && cell.input.value === input.value ? cell.input : { kind: "value", value: input.value };
        }
        if (input?.kind === "formula") input = { kind: "formula", formula: authority.translate(input.formula,
          vertical ? index - sample.address[coordinate] : 0, vertical ? 0 : index - sample.address[coordinate]) };
        const differentInput = !sameWorkbookInputValue(input, cell.input);
        if (!options.overwrite && (cell.input || cell.hyperlink)
          && (differentInput || !sameWorkbookHyperlink(hyperlink, cell.hyperlink))) {
          throw new WorkbookError("invalid-input", "The fill would replace an existing destination cell. Confirm overwrite or choose an empty range.");
        }
        changed ||= differentInput;
      }
      if (options.mode !== "withoutFormat") format = replaceWorkbookTableFormat(inherited(cell.address), appearance?.normal, styles[sampleIndex]!);
      overlay.set({ ...cell, input: input && copyWorkbookCell(input), hyperlink, format });
    }
  }
  return changed;
}
