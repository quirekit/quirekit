import { WorkbookError } from "../model/error";
import type { WorkbookCellResult, WorkbookValue } from "../model/types";

/** @param caseSensitive - Compare text exactly. @returns Interned typed values scoped to one planning pass. */
export function workbookResultKeys(caseSensitive: boolean) {
  const values = new Map<WorkbookValue | null, number>(), errors = new Map<string, number>();
  let nextId = 0;

  /** @param result - Resolved scalar or error. @returns Small identity retaining the source type. */
  return function identify(result: WorkbookCellResult): number {
    if (result.status === "error") {
      const known = errors.get(result.code);
      if (known !== undefined) return known;
      errors.set(result.code, nextId);
      return nextId++;
    }
    if (result.status !== "value") throw new WorkbookError("calculation-unavailable", "Calculate the source cells before comparing values.");
    const value = typeof result.value === "string" && !caseSensitive ? result.value.toUpperCase() : result.value;
    const known = values.get(value);
    if (known !== undefined) return known;
    values.set(value, nextId);
    return nextId++;
  };
}
