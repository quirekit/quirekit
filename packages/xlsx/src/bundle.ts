import { zipSync } from "fflate";
import type { WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx } from "./create";

/** @param workbooks - Independent data workbooks. @returns ZIP with distinct, flat XLSX entries. */
export function createXlsxBundle(workbooks: readonly WorkbookSnapshot[]): Uint8Array {
  const files: Record<string, Uint8Array> = Object.create(null);
  const names = new Set<string>();
  for (const workbook of workbooks) {
    const base = workbook.name.replace(/\.xlsx$/iu, "").replace(/[\\/:*?"<>|\u0000-\u001f]/gu, " ").trim() || "Workbook";
    let name = base + ".xlsx";
    for (let index = 2; names.has(name.normalize().toUpperCase()); index++) name = base + " (" + index + ").xlsx";
    names.add(name.normalize().toUpperCase());
    files[name] = createXlsx(workbook);
  }
  return zipSync(files, { level: 0 });
}
