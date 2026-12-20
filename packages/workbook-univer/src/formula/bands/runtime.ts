import { workbookColumns, workbookLiteralResult, WorkbookError,
  type WorkbookCalculation, type WorkbookCalculationFactory, type WorkbookCalculationSource, type WorkbookCellChange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../calculation";
import { formatGridCellResult } from "../../number-format";
import { univerCheckpointInputs } from "../model/unit";
import { indexCalculationRows } from "./directory";
import type { UniverRowCalculationOptions } from "./types";

import { calculateUniverRowBatch, maximumBatchCells as maxInputs, maximumBatchFormulas as maxFormulas } from "./batch";

/** @param snapshot - Ordinary worksheet coordinates, kept across every window.
 * @param options - Optional lifetime and progress of initial loading. @returns Bounded native calculation adapter. */
async function open(snapshot: WorkbookCalculationSource, options: UniverRowCalculationOptions): Promise<WorkbookCalculation> {
  options.signal?.throwIfAborted();
  const { id, name, dateSystem } = snapshot;
  const { sheets, rows, total, validate } = await indexCalculationRows(snapshot);
  options.signal?.throwIfAborted();
  const ordered = [...sheets.values()];
  const seed = { id, name, dateSystem, version: 1 as const, revision: snapshot.revision };
  const empty = ordered.map(({ id, name }) => ({ id, name, cells: [] }));
  const tools = await openUniverWorkbookCalculation({ ...seed, sheets: empty });

  /** @param targets - Rows containing a formula, or touched in the current revision.
   * @param initial - Initial opening is cancellable until the editor installs the workbook. */
  async function solve(targets: ReadonlySet<number>, initial: boolean): Promise<void> {
    let batch: number[] = [], cells = 0, formulas = 0, finished = 0;
    /** Executes a complete set of row dependencies in original coordinates and releases its dependency graph. */
    async function flush(): Promise<void> {
      if (!formulas) { batch = []; cells = 0; return; }
      if (initial) options.signal?.throwIfAborted();
      const slices = ordered.map(({ id, name, rows }) => ({ id, name, cells: batch.flatMap(row => rows.get(row) ?? []) }));
      const calculate = initial && options.run ? options.run : calculateUniverRowBatch;
      const output = await calculate({ ...seed, sheets: slices });
      if (output.length !== formulas) throw new WorkbookError("calculation-failed", "大表公式计算未完成，请检查引用。");
      let at = 0;
      for (const { id, cells } of slices) {
        const target = sheets.get(id)!;
        for (const { row, column, input } of cells) if (input.kind === "formula") {
          const result = output[at++]!;
          if (result.status !== "value" && result.status !== "error" || result.status === "value" && result.value === null) {
            throw new WorkbookError("calculation-failed", "大表公式计算未完成，请检查引用。");
          }
          target.results.set(row * workbookColumns + column, Object.freeze(result));
        }
      }
      finished += formulas;
      batch = []; cells = formulas = 0;
      if (initial) {
        options.progress?.(finished, total);
        await new Promise(resolve => setTimeout(resolve, 0));
        options.signal?.throwIfAborted();
      }
    }

    // A cross-sheet edge always stays inside one window. Never divide the same row across solves.
    for (const row of targets) {
      let count = 0, expressions = 0;
      for (const sheet of ordered) for (const cell of sheet.rows.get(row) ?? []) {
        count++;
        if (cell.input.kind === "formula") expressions++;
      }
      if (count > maxInputs || expressions > maxFormulas) throw new WorkbookError("resource-limit", "单行数据过多，无法分批计算。");
      if (cells + count > maxInputs || formulas + expressions > maxFormulas) await flush();
      batch.push(row); cells += count; formulas += expressions;
    }
    await flush();
  }

  /** @param changes - Proposed cells. @param conditional - Unsupported display formula rules. */
  function validateChanges(changes: readonly WorkbookCellChange[], conditional?: readonly unknown[]): void {
    if (conditional?.length) throw new WorkbookError("calculation-unavailable", "大表分批计算暂不支持条件格式。");
    for (const { address: { row }, after } of changes) validate(row, after);
  }

  /** @param changes - Validated authoritative input deltas. @returns Rows needing fresh cross-sheet results. */
  function update(changes: readonly WorkbookCellChange[]) {
    const touched = new Set<number>();
    for (const { address: { sheetId, row, column }, after } of changes) {
      const sheet = sheets.get(sheetId)!;
      const next = (sheet.rows.get(row) ?? []).filter(cell => cell.column !== column);
      if (after) next.push({ row, column, input: after });
      if (next.length) sheet.rows.set(row, next);
      else sheet.rows.delete(row);
      sheet.results.delete(row * workbookColumns + column);
      touched.add(row);
    }
    return touched;
  }

  try { await solve(rows, true); }
  catch (error) { tools.close(); throw error; }
  return {
    translate: tools.translate,
    /** @param result - Scalar result. @param pattern - Native number mask. @returns Display text for this workbook. */
    formatResult(result, pattern) { return formatGridCellResult(result, pattern, dateSystem ?? "1900"); },
    validateChanges,
    /** @param changes - Authorized input patch. @param conditional - Unsupported display formula rules. */
    async apply(changes, conditional) {
      validateChanges(changes, conditional);
      await solve(update(changes), false);
    },
    /** @param address - Current formula or literal. @returns A scalar from the last settled calculation. */
    read({ sheetId, row, column }) {
      const sheet = sheets.get(sheetId);
      return sheet?.results.get(row * workbookColumns + column)
        ?? workbookLiteralResult(sheet?.rows.get(row)?.find(cell => cell.column === column)?.input ?? null);
    },
    /** Releases retained results and the native reference translator. */
    close() { tools.close(); sheets.clear(); ordered.length = 0; }
  };
}

/** @param options - Opening hooks, never retained as dependencies of individual cell edits.
 * @returns A calculation factory for scalar automatic workbooks whose references stay on the same row. */
export function createUniverRowCalculation(options: UniverRowCalculationOptions = {}): WorkbookCalculationFactory {
  let initial = true;
  /** @param source - Temporary reader for the current committed inputs.
   * @returns An independent projection that retains only the validated rows. */
  function openInitialInputs(source: WorkbookCalculationSource): Promise<WorkbookCalculation> {
    const hooks = initial ? options : {};
    initial = false;
    return open(source, hooks);
  }
  return Object.assign((snapshot: WorkbookSnapshot) => openInitialInputs(univerCheckpointInputs(snapshot)), { openInitialInputs });
}
