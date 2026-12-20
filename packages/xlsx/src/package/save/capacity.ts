import type { XlsxPackage } from "../types";
import { readXlsxXmlPartText } from "../../opc/xml";
import { indexXlsxWorksheetRowBatches } from "../../worksheet/data/rows";
import { validateWorkbookRowCalculation, type WorkbookSnapshot } from "@quirekit/workbook";
import { zipSync } from "fflate";
import { assertXlsxInputSize, checkXlsxParts } from "../../opc/archive";
import { XlsxReadBudget } from "../../worksheet/data/budget";
import { prefixXlsxFormulaFunctions } from "../../worksheet/formula/prefix";

/** @param snapshot - The exact revision to be saved, including hidden worksheets.
 * @param writeInputs - Whether the writer will encode native function prefixes.
 * @param source - Original indexed worksheet ownership.
 * @param parts - Finished XML when rechecking the actual output, including any changed row shapes.
 * @returns Reader allowance left for the final archive, without rebuilding the workbook. */
function reserveInputs(snapshot: WorkbookSnapshot, writeInputs: boolean, source: XlsxPackage, parts?: Record<string, Uint8Array>): XlsxReadBudget {
  const budget = new XlsxReadBudget(0, {}, source.rowCalculation);
  const derived = new Map<string, number>();
  for (const entry of snapshot.formulaResults ?? []) {
    if (entry.spill) derived.set(entry.sheetId, (derived.get(entry.sheetId) ?? 0) + entry.spill.values.length);
  }
  for (const sheet of snapshot.sheets) {
    // The XML preflight sees spill caches, but only authored inputs survive into the next sheet.
    const outputs = derived.get(sheet.id) ?? 0;
    if (outputs) {
      const formulas = sheet.cells.reduce((sum, cell) => sum + Number(cell.input.kind === "formula"), 0);
      budget.check(sheet.cells.length + outputs, formulas);
    }
    let packed = source.numericIndexes?.get(sheet.id);
    if (packed && parts) {
      // Revalidate the actual markup. Text replacements or a newly added style can disqualify a row.
      const path = source.sheetPaths.get(sheet.id)!;
      const part = parts[path];
      packed = part && part.length >= 4 * 1024 * 1024 && !derived.size
        ? indexXlsxWorksheetRowBatches(readXlsxXmlPartText(part, path), budget, true)?.packed : undefined;
      if (source.rowCalculation && part && part.length >= 4 * 1024 * 1024 && !packed) throw new Error("该工作表无法按行分批读取。");
    }
    if (packed) budget.consumeNumeric(0, packed.styleBytes);
    for (const { input, row, column } of sheet.cells) {
      if (packed && input.kind === "value" && typeof input.value === "number" && column < (packed.rows.get(row)?.count ?? 0)) {
        budget.consumeNumeric(1);
        continue;
      }
      if (writeInputs && input.kind === "formula" && input.formula.includes("(")) {
        budget.consume({ kind: "formula", formula: "=" + prefixXlsxFormulaFunctions(input.formula.slice(1)) });
      } else budget.consume(input);
    }
  }
  return budget;
}

/** @param snapshot - Committed inputs to reserve before allocating worksheet XML.
 * @param writeInputs - Whether inputs and their cached results are being rewritten.
 * @param check - Whether the caller requires local editing capacity on reopen.
 * @param source - Native baseline containing any verified numeric row spans.
 * @returns A single-use packer for the final set of parts. */
export function createXlsxPacker(snapshot: WorkbookSnapshot, writeInputs: boolean, check: boolean, source: XlsxPackage) {
  if (source.rowCalculation) validateWorkbookRowCalculation(snapshot);
  const initial = check ? reserveInputs(snapshot, writeInputs, source) : undefined;

  /** @param parts - Finished XML, drawings, images and retained source parts.
   * @returns The archive only after accounting for its actual compressed and expanded sizes. */
  return function pack(parts: Record<string, Uint8Array>): Uint8Array {
    // All encoders replace modified parts. Reject any write that touched an opaque chart, its links or its literal source.
    for (const path of source.protectedParts ?? []) {
      if (!source.parts[path] || parts[path] !== source.parts[path]) throw new Error("无法修改原样保留的图表工作表或关联部件。");
    }
    if (initial) checkXlsxParts(parts);
    const budget = initial && source.numericIndexes?.size ? reserveInputs(snapshot, writeInputs, source, parts) : initial;
    const bytes = zipSync(parts, { level: 3 });
    if (budget) {
      assertXlsxInputSize(bytes.byteLength);
      budget.chargePackage(bytes.byteLength, parts);
    }
    return bytes;
  };
}
