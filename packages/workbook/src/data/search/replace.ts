import { sameWorkbookCell, workbookCellTextLimit } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { parseWorkbookInput } from "../../model/input";
import { replaceWorkbookTextSpans } from "../../model/text-replacement";
import type { WorkbookCell, WorkbookStoredCell, WorkbookTextRange } from "../../model/types";
import type { createWorkbookSearchBudget } from "./budget";
import { compileWorkbookSearch } from "./pattern";
import { workbookSearchInput } from "./read";
import type { WorkbookReplacement, WorkbookReplaceOptions } from "./types";

/** @param input - An authored input. @param text - Its original text form. @param value - Replacement substring.
 * @param matches - Disjoint changed spans. @param charge - Accounts for new text before allocating it.
 * @returns The new typed input, or null for an empty cell. */
function replaceInput(input: WorkbookCell, text: string, value: string, matches: readonly WorkbookTextRange[],
  charge: (units: number) => void): WorkbookCell | null {
  if (input.kind === "value" && typeof input.value === "string") {
    return replaceWorkbookTextSpans({ ...input, value: input.value }, matches.map(({ start, end }) =>
      ({ start, before: text.slice(start, end), after: value })), charge);
  }
  let length = text.length;
  for (const { start, end } of matches) length += value.length - (end - start);
  if (length > workbookCellTextLimit) throw new WorkbookError("resource-limit", "Replacement would exceed 32767 characters in a cell.");
  if (!length) return null;
  charge(length);
  let cursor = 0;
  const parts: string[] = [];
  for (const { start, end } of matches) {
    parts.push(text.slice(cursor, start), value);
    cursor = end;
  }
  parts.push(text.slice(cursor));
  const result = parts.join("");
  const parsed = parseWorkbookInput(result);
  return input.kind !== "formula" && parsed?.kind === "formula" ? { kind: "value", value: result } : parsed;
}

/** @param cells - Current draft inputs in the declared range. @param options - Pattern and replacement.
 * @param budget - Shared work budget for the whole transaction. @returns Only changed points, before authorization or writes. */
export function planWorkbookReplacements(cells: Iterable<WorkbookStoredCell>, options: WorkbookReplaceOptions,
  budget: ReturnType<typeof createWorkbookSearchBudget>): WorkbookReplacement[] {
  const match = compileWorkbookSearch(options, budget.text);
  const changes: WorkbookReplacement[] = [];
  for (const { row, column, input } of cells) {
    budget.cell();
    const text = workbookSearchInput(input);
    if (!text) continue;
    const matches = [...match(text)].filter(({ start, end }) => text.slice(start, end) !== options.replacement);
    if (!matches.length) continue;
    const after = replaceInput(input, text, options.replacement, matches, budget.text);
    if (!sameWorkbookCell(input, after)) changes.push({ row, column, input: after });
  }
  return changes;
}
