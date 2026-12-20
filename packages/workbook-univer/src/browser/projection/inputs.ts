import type { ICellData, IObjectMatrixPrimitiveType } from "@univerjs/core";
import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookPresentationInputVisitor, WorkbookPresentationRead,
  WorkbookSession } from "@quirekit/workbook";
import type { GridCellImageInput } from "../presentation/image/types";
import { toGridArrayValue, toGridCell } from "../values";
import { createGridFormulaProjection } from "./formula-results";
import { readGridPresentation } from "./source";

/** @param session - Current published worksheet values. @param address - Cell position.
 * @param input - Authored cell or cleared position. @param result - Already published value during initialization.
 * @returns Payload for the initial matrix or a later committed edit. */
export function projectGridInput(session: WorkbookSession, address: WorkbookAddress, input: WorkbookCell | null,
  result?: WorkbookCellResult): ICellData | null {
  if (!input) {
    const cell = session.readCell(address);
    return cell.spill ? toGridArrayValue(cell.result) : null;
  }
  const formulaResult = result ?? (input.kind === "formula" ? session.readCell(address).result : undefined);
  return toGridCell(input, formulaResult, input.kind === "value" && input.textRuns?.length ? session.readFormat(address) : undefined);
}

/** @returns Input-only worksheet data before positioning the view, formats and drawings. */
function emptySheet() {
  const cellData: IObjectMatrixPrimitiveType<ICellData> = {};
  return { cellData, lastRow: 0, lastColumn: 0 };
}

/** @param session - Published data owner. @param source - Metadata and readers at one revision.
 * @returns Shared projection logic for both staged and synchronous mounts. */
function gridInputs(session: WorkbookSession, source: WorkbookPresentationRead) {
  const sheets = new Map<string, ReturnType<typeof emptySheet>>();
  const formulas = createGridFormulaProjection();
  const imageInputs: GridCellImageInput[] = [];
  let finished = 0;
  /** @param sheetId - Stable ID, including hidden worksheets. @returns Ordered visitor for this sheet only. */
  function begin(sheetId: string): WorkbookPresentationInputVisitor {
    const sheet = emptySheet();
    sheets.set(sheetId, sheet);
    return (row, column, input, result) => {
      const address = { sheetId, row, column };
      const data = projectGridInput(session, address, input, result)!;
      (sheet.cellData[row] ??= {})[column] = data;
      if (input.kind === "formula") formulas.record(address, data);
      else if (input.kind === "image") imageInputs.push({ address, input });
      sheet.lastRow = Math.max(sheet.lastRow, row);
      sheet.lastColumn = Math.max(sheet.lastColumn, column);
      finished++;
    };
  }
  return { begin, get finished() { return finished; }, source, sheets, formulas, imageInputs };
}

// A grid mutates its matrix during installation. Only one mount may ever claim the prepared data.
const prepared = new WeakMap<WorkbookSession, () => ReturnType<typeof gridInputs>>();

/** @param session - Candidate session before publishing its grid.
 * @param pause - Host yields and checks cancellation after the given cumulative number of inputs.
 * @returns Completion when the next mount can consume this revision once. Older hosts still mount synchronously. */
export async function prepareWorkbookGridInputs(session: WorkbookSession, pause: (finished: number) => Promise<void>): Promise<void> {
  prepared.get(session)?.();
  const source = session.readPresentation?.();
  if (!source?.visitInputsInBatches) return;
  const data = gridInputs(session, source);
  let reported = 0;
  /** @returns A browser scheduling opportunity before reading any further cells. */
  async function checkpoint(): Promise<void> {
    reported = data.finished;
    await pause(reported);
    if (!session.isOpen() || session.revision !== source!.revision) throw new Error("工作簿已更新，请重新准备编辑网格。");
  }
  for (const { id } of source.sheets) {
    await source.visitInputsInBatches(id, data.begin(id), checkpoint);
    if (reported !== data.finished) await checkpoint();
  }
  // A close, a commit or another complete preparation can supersede this matrix before a grid is attached.
  if (!session.isOpen() || session.revision !== source.revision) throw new Error("工作簿已更新，请重新准备编辑网格。");
  prepared.get(session)?.();
  const stop = session.subscribe(release);
  const close = session.onClose(release);
  /** @returns The completed matrix after detaching its temporary listeners. */
  function release() {
    prepared.delete(session);
    stop();
    close();
    return data;
  }
  prepared.set(session, release);
}

/** @param session - Session being mounted. @returns Its single-use matrix or current inputs for a regular mount. */
export function takeGridInputs(session: WorkbookSession) {
  const ready = prepared.get(session)?.();
  if (ready && session.isOpen() && ready.source.revision === session.revision) return ready;
  const source = readGridPresentation(session);
  const inputs = gridInputs(session, source);
  for (const sheet of source.sheets) source.visitInputs(sheet.id, inputs.begin(sheet.id));
  return inputs;
}
