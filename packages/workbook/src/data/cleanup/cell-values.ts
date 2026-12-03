import { workbookCellTextLimit } from "../../model/cell";
import { workbookColumns, workbookRangeContains } from "../../model/range";
import { replaceWorkbookTextSpans } from "../../model/text-replacement";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { createWorkbookSearchBudget } from "../search/budget";
import type { WorkbookCleanupPlan, WorkbookCleanupReader, WorkbookCleanupWrite, WorkbookFormulaValuesPreview,
  WorkbookFormulaValuesSkipped, WorkbookRemoveSpacesPreview } from "./types";

/** @param range - Bounded cleanup scope. @returns Addresses in worksheet order. */
function* addresses({ sheetId, startRow, endRow, startColumn, endColumn }: WorkbookRange): IterableIterator<WorkbookAddress> {
  for (let row = startRow; row <= endRow; row++) {
    for (let column = startColumn; column <= endColumn; column++) yield { sheetId, row, column };
  }
}

/** @param text - Text to review. @returns A bounded excerpt. */
function sampleText(text: string): string {
  return text.length > 300 ? text.slice(0, 300) + "…" : text;
}

/** @param source - Explicit text selection. @param reader - Current authored text. @returns Text edits without number or formula inference. */
export function planWorkbookRemoveSpaces(source: WorkbookRange, reader: WorkbookCleanupReader): WorkbookCleanupPlan {
  const writes: WorkbookCleanupWrite[] = [];
  const sample: WorkbookRemoveSpacesPreview["sample"][number][] = [];
  const budget = createWorkbookSearchBudget();
  for (const address of addresses(source)) {
    const input = reader.input(address);
    if (input?.kind !== "value" || typeof input.value !== "string" || reader.covered?.(address)) continue;
    const { value, textRuns } = input;
    budget.text(value.length);
    if (!value.includes(" ")) continue;
    const text = value.replaceAll(" ", "");
    const replacement = !text ? null : textRuns?.length
      ? replaceWorkbookTextSpans({ kind: "value", value, textRuns }, Array.from(value.matchAll(/ +/gu),
        match => ({ start: match.index, before: match[0], after: "" })), budget.text)
      : { kind: "value" as const, value: text };
    writes.push({ address, input: replacement });
    if (sample.length < 12) sample.push({ address, before: sampleText(value), after: text ? sampleText(text) : null });
  }
  return { preview: { kind: "removeCellSpaces", source, output: source, changedCells: writes.length, sample }, writes };
}

/** @param cells - A scalar formula position or its complete spill. @param read - Current calculation results.
 * @returns All writable results together, or the reason to preserve the formula and every derived cell. */
function calculatedWrites(cells: Iterable<WorkbookAddress>, read: WorkbookCleanupReader["result"]):
  WorkbookCleanupWrite[] | Exclude<keyof WorkbookFormulaValuesSkipped, "partialSpills"> {
  const writes: WorkbookCleanupWrite[] = [];
  for (const address of cells) {
    const result = read(address);
    if (result.status === "error") return "errors";
    if (result.status !== "value") return "unavailable";
    const value = result.value;
    if (typeof value === "string" && value.length > workbookCellTextLimit || typeof value === "number" && !Number.isFinite(value)) {
      return "unsupported";
    }
    writes.push({ address, input: value === null ? null : { kind: "value", value } });
  }
  return writes;
}

/** @param source - Explicit source selection. @param reader - Inputs and calculated values of one revision.
 * @returns Typed replacements, preserving complete array outputs and reporting retained formulas. */
export function planWorkbookFormulaValues(source: WorkbookRange, reader: WorkbookCleanupReader): WorkbookCleanupPlan {
  const writes: WorkbookCleanupWrite[] = [];
  const visited = new Set<number>();
  const skipped = { errors: 0, unavailable: 0, partialSpills: 0, unsupported: 0 };
  let convertedFormulas = 0;
  for (const address of addresses(source)) {
    const spill = reader.spillRange?.(address);
    if (spill) {
      // Check each array once, including when the selection contains only derived cells.
      const anchor = spill.startRow * workbookColumns + spill.startColumn;
      if (visited.has(anchor)) continue;
      visited.add(anchor);
      if (!workbookRangeContains(source, spill)) { skipped.partialSpills++; continue; }
    } else if (reader.input(address)?.kind !== "formula" || reader.covered?.(address)) continue;

    const values = calculatedWrites(spill ? addresses(spill) : [address], reader.result);
    if (typeof values === "string") { skipped[values]++; continue; }
    for (const write of values) writes.push(write);
    convertedFormulas++;
  }

  // Keep authorization runs and the bounded preview in worksheet order after collecting array blocks.
  writes.sort((a, b) => a.address.row - b.address.row || a.address.column - b.address.column);
  const sample: WorkbookFormulaValuesPreview["sample"] = writes.slice(0, 12).map(({ address, input }) => {
    const before = reader.input(address);
    const value = input?.kind === "value" ? input.value : null;
    return { address, before: before?.kind === "formula" ? sampleText(before.formula) : null,
      after: typeof value === "string" ? sampleText(value) : value };
  });
  return { preview: { kind: "convertFormulasToValues", source, output: source, changedCells: writes.length, convertedFormulas, skipped, sample }, writes };
}
