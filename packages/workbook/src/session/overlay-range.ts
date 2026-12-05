import type { WorkbookCommandContext } from "../commands/types";
import type { WorkbookDefinedName } from "../formula/names/types";
import { copyWorkbookCell, sameWorkbookInputValue } from "../model/cell";
import { WorkbookError } from "../model/error";
import { formatWorkbookRange } from "../model/range";
import type { WorkbookAddress, WorkbookCell, WorkbookRange } from "../model/types";
import { patchWorkbookCellFormat } from "../presentation/format";
import { copyWorkbookHyperlink } from "../presentation/hyperlink/model";
import { sourceWorkbookCellAppearance } from "../presentation/table/styles/source";
import type { WorkbookAppearance } from "../presentation/types";
import type { createWorkbookOverlay } from "./overlay";

/**
 * Gives a command access only to the cells in its declared range.
 * @param overlay - Isolated cells after preceding commands.
 * @param target - Validated write rectangle.
 * @param commandName - Command description used in out-of-range errors.
 * @param isCovered - Whether a position is covered by a merge with a different anchor.
 * @param onInputWrite - Observes accepted input writes and whether each value changed at this step.
 * @param definedNames - Transaction-local definitions after prior commands.
 * @param appearance - Native styles at the current draft coordinates.
 * @returns Range-checked reads, writes, and formatting.
 */
export function workbookOverlayRange(
  overlay: ReturnType<typeof createWorkbookOverlay>,
  { sheetId, startRow, endRow, startColumn, endColumn }: WorkbookRange,
  commandName: string,
  isCovered: (address: WorkbookAddress) => boolean,
  onInputWrite: (address: WorkbookAddress, input: WorkbookCell | null, changed: boolean) => void,
  definedNames: () => readonly WorkbookDefinedName[],
  appearance: WorkbookAppearance | undefined
): Pick<WorkbookCommandContext, "get" | "set" | "format" | "setHyperlink"> {
  /**
   * @param row - Candidate row.
   * @param column - Candidate column.
   * @returns Location inside the declared range.
   */
  function address(row: number, column: number): WorkbookAddress {
    if (!Number.isInteger(row) || row < startRow || row > endRow
      || !Number.isInteger(column) || column < startColumn || column > endColumn) {
      throw new WorkbookError("invalid-input", `Command ${commandName} exceeded its declared range.`);
    }
    return { sheetId, row, column };
  }

  /** @param id - Stable link reference. @returns Its definition in the current transaction. */
  function linkName(id: string): WorkbookDefinedName {
    const name = definedNames().find(item => item.id === id);
    if (!name) throw new WorkbookError("invalid-input", "The hyperlink's defined name does not exist.");
    return name;
  }

  return {
    get: (row, column) => overlay.get(address(row, column)).input,
    set(row, column, input, hyperlink) {
      const cell = overlay.get(address(row, column));
      if ((input || hyperlink) && isCovered(cell.address)) {
        throw new WorkbookError("invalid-input", "Write to the anchor of the merged cell or split the range before writing here.");
      }
      const nextLink = hyperlink === undefined ? input && cell.hyperlink : hyperlink && copyWorkbookHyperlink(hyperlink);
      if (hyperlink?.target.kind === "worksheet") overlay.sheetName(hyperlink.target.range.sheetId);
      if (hyperlink?.target.kind === "definedName") linkName(hyperlink.target.nameId);
      overlay.set({ ...cell, input: input && copyWorkbookCell(input), hyperlink: nextLink });
      onInputWrite(cell.address, input, !sameWorkbookInputValue(cell.input, input));
    },
    setHyperlink(row, column, link, text) {
      const cell = overlay.get(address(row, column));
      const display = text === undefined ? cell.hyperlink?.display : undefined;
      const tooltip = link?.tooltip ?? cell.hyperlink?.tooltip;
      const hyperlink = link && copyWorkbookHyperlink({ ...link, display, tooltip });
      let input = cell.input;
      if (hyperlink) {
        if (isCovered(cell.address)) throw new WorkbookError("invalid-input", "Choose the anchor of the merged cell for its hyperlink.");
        const destination = hyperlink.target;
        let label: string;
        if (destination.kind === "external") label = destination.href;
        else if (destination.kind === "worksheet") label = overlay.sheetName(destination.range.sheetId) + "!" + formatWorkbookRange(destination.range);
        else {
          const name = linkName(destination.nameId);
          const previous = cell.hyperlink?.target;
          if (name.target.kind !== "range" && (previous?.kind !== "definedName" || previous.nameId !== destination.nameId)) {
            throw new WorkbookError("invalid-input", "Choose a defined name that refers to a worksheet range.");
          }
          label = name.name;
        }
        const value = text ?? (input === null && !hyperlink.display ? label : undefined);
        if (value !== undefined && (input?.kind !== "value" || input.value !== value)) input = copyWorkbookCell({ kind: "value", value });
      }
      overlay.set({ ...cell, input, hyperlink });
      if (!sameWorkbookInputValue(cell.input, input)) onInputWrite(cell.address, input, true);
    },
    format(row, column, patch) {
      const cell = overlay.get(address(row, column));
      const basis = patch.horizontal !== undefined || patch.indent !== undefined ? sourceWorkbookCellAppearance(appearance, cell.address) : undefined;
      overlay.set({ ...cell, format: patchWorkbookCellFormat(cell.format, patch, basis) });
    }
  };
}
