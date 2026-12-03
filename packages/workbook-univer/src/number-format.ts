import { DateSystem, numfmt } from "@univerjs/core";
import type { WorkbookCellResult } from "@quirekit/workbook";

/** @param result - Cell result from the current calculation. @param pattern - Effective native number format.
 * @param dateSystem - Date serial epoch used by the workbook. @returns Display text using Univer's number formatter. */
export function formatGridCellResult(result: WorkbookCellResult, pattern: string | undefined, dateSystem: "1900" | "1904"): string {
  if (result.status === "error") return result.code;
  if (result.status !== "value" || result.value === null) return "";
  if (typeof result.value === "boolean") return result.value ? "TRUE" : "FALSE";
  if (!pattern && typeof result.value === "string") return result.value;
  return numfmt.format(pattern ?? "General", result.value, {
    dateSystem: dateSystem === "1904" ? DateSystem.Date1904 : DateSystem.Date1900,
    invalid: String(result.value)
  });
}

/** @param code - User-authored native format. @param sample - Active value or representative number.
 * @param dateSystem - Worksheet serial-date epoch.
 * @returns Preview using the grid's current format parser, or undefined for an unsupported code. */
export function previewGridNumberFormat(code: string, sample: string | number | boolean, dateSystem: "1900" | "1904") {
  if (!code.trim() || code.length > 255 || /[\u0000-\u001F]/u.test(code)) return;
  try {
    if (!numfmt.isValidFormat(code)) return;
    const options = { dateSystem: dateSystem === "1904" ? DateSystem.Date1904 : DateSystem.Date1900 };
    const color = numfmt.formatColor(code, sample, options);
    return { text: formatGridCellResult({ status: "value", value: sample }, code, dateSystem),
      color: typeof color === "string" ? color : undefined };
  } catch { return undefined; }
}
