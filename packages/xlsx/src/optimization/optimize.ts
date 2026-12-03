import { zipSync } from "fflate";
import { writePart } from "../opc/xml";
import { removeXlsxEmptyCells } from "./blanks";
import { readXlsxOptimizationPackage } from "./package";
import { removeXlsxConditionalDuplicates } from "./rules";
import { compactXlsxCellStyles } from "./styles";
import type { XlsxOptimizationPart, XlsxOptimizationResult } from "./types";

/** @param source - XLSX bytes from the approved source revision.
 * @returns A strictly smaller native copy, or an explanation when original bytes should be used. */
export function optimizeXlsx(source: Uint8Array): XlsxOptimizationResult {
  const originalSize = source.byteLength;
  const scope = readXlsxOptimizationPackage(source);
  if (scope.limitation) return { originalSize, limitation: scope.limitation };
  const { parts, workbook, sheets, styles } = scope;
  const changed = new Set<XlsxOptimizationPart>();
  const duplicateStyles = styles ? compactXlsxCellStyles(workbook.root, styles, sheets, changed) : 0;
  let emptyCells = 0, duplicateRules = 0;
  for (const sheet of sheets) {
    const cells = removeXlsxEmptyCells(sheet.root);
    const rules = removeXlsxConditionalDuplicates(sheet.root);
    emptyCells += cells;
    duplicateRules += rules;
    if (cells || rules) changed.add(sheet);
  }

  // Retain a lossless repack option in case XML normalization offsets the structural savings.
  const lossless = zipSync(parts, { level: 9 });
  if (changed.size) {
    const edited = { ...parts };
    for (const { path, xml } of changed) edited[path] = writePart(xml);
    const bytes = zipSync(edited, { level: 9 });
    if (bytes.length < originalSize && bytes.length <= lossless.length) {
      return { originalSize, optimized: { bytes, emptyCells, duplicateStyles, duplicateRules } };
    }
  }
  if (lossless.length < originalSize) {
    return { originalSize, optimized: { bytes: lossless, emptyCells: 0, duplicateStyles: 0, duplicateRules: 0 } };
  }
  return { originalSize };
}
