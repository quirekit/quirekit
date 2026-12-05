import { copyWorkbookCell } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import type { WorkbookCalculatedTableColumn, WorkbookStructuredTable } from "./types";

/** @param table - Exact table definition. @returns Validated formula templates in worksheet column order. */
export function copyWorkbookCalculatedColumns({ range, calculatedColumns }: WorkbookStructuredTable): readonly WorkbookCalculatedTableColumn[] | undefined {
  if (calculatedColumns === undefined) return;
  if (!Array.isArray(calculatedColumns)) throw new WorkbookError("invalid-input", "原生表计算列的定义无效。");
  const columns = new Set<number>();
  const entries: WorkbookCalculatedTableColumn[] = [];
  for (const entry of calculatedColumns) {
    if (!entry || !Number.isSafeInteger(entry.column) || entry.column < range.startColumn || entry.column > range.endColumn
      || columns.has(entry.column)) throw new WorkbookError("invalid-input", "原生表计算列必须使用唯一的表内列。");
    const { column, formula } = entry;
    copyWorkbookCell({ kind: "formula", formula });
    columns.add(column);
    entries.push(Object.freeze({ column, formula }));
  }
  if (entries.length) return Object.freeze(entries.sort((a, b) => a.column - b.column));
}

/** @param before - Original column templates. @param after - Proposed column templates. @returns Whether their bindings match. */
export function sameWorkbookCalculatedColumns(before?: readonly WorkbookCalculatedTableColumn[], after?: readonly WorkbookCalculatedTableColumn[]): boolean {
  if (before === after) return true;
  if ((before?.length ?? 0) !== (after?.length ?? 0)) return false;
  return before?.every(({ column, formula }, index) => column === after![index]!.column && formula === after![index]!.formula) ?? true;
}
