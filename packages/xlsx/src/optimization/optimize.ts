import { zipSync } from "fflate";
import { writePart } from "../opc/xml";
import { removeXlsxEmptyCells } from "./blanks";
import { compressXlsxImageParts } from "./images";
import { readXlsxOptimizationPackage } from "./package";
import { removeXlsxConditionalDuplicates } from "./rules";
import { compactXlsxCellStyles } from "./styles";
import type { XlsxImageCompressor, XlsxOptimizationPackage, XlsxOptimizationPart, XlsxOptimizationResult, XlsxOptimizedCopy } from "./types";

/** @param source - XLSX bytes from the approved source revision.
 * @returns A strictly smaller native copy, or an explanation when original bytes should be used. */
export function optimizeXlsx(source: Uint8Array): XlsxOptimizationResult {
  const originalSize = source.byteLength;
  const scope = readXlsxOptimizationPackage(source);
  if (scope.limitation) return { originalSize, limitation: scope.limitation };
  return optimizationResult(originalSize, compactXlsxPackage(scope).copy);
}

/** @param source - XLSX bytes from the approved source revision. @param encode - Local image encoder chosen by the host.
 * @returns A strictly smaller copy, using re-encoded images only when the resulting archive saves more space. */
export async function optimizeXlsxWithImages(source: Uint8Array, encode: XlsxImageCompressor): Promise<XlsxOptimizationResult> {
  const originalSize = source.byteLength;
  const scope = readXlsxOptimizationPackage(source);
  if (scope.limitation) return { originalSize, limitation: scope.limitation };
  const { parts, copy } = compactXlsxPackage(scope);
  const images = await compressXlsxImageParts(scope, encode);
  if (images.size) {
    const bytes = zipSync({ ...parts, ...Object.fromEntries(images) }, { level: 9 });
    if (bytes.length < copy.bytes.length) return optimizationResult(originalSize, { ...copy, bytes, compressedImages: images.size });
  }
  return optimizationResult(originalSize, copy);
}

/** @param originalSize - Uploaded archive size. @param copy - Smallest candidate produced in this scan.
 * @returns A downloadable file only when it shrinks the source. */
function optimizationResult(originalSize: number, copy: XlsxOptimizedCopy): XlsxOptimizationResult {
  return copy.bytes.length < originalSize ? { originalSize, optimized: copy } : { originalSize };
}

/** @param source - Validated workbook package. @returns The smaller of the lossless packings and its native parts. */
function compactXlsxPackage({ parts, workbook, sheets, styles }: XlsxOptimizationPackage) {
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
    if (bytes.length <= lossless.length) return { parts: edited, copy: { bytes, emptyCells, duplicateStyles, duplicateRules } };
  }
  return { parts, copy: { bytes: lossless, emptyCells: 0, duplicateStyles: 0, duplicateRules: 0 } };
}
