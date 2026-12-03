import { WorkbookError } from "../../model/error";
import { fitsExcelNumber } from "../../model/number";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookCleanupReader, WorkbookCleanupWrite, WorkbookNumberConversionPreview, WorkbookNumberTextOptions } from "./types";

/** Accepted native value, or the reason an original string must survive. */
type ParsedNumber = { readonly kind: "value"; readonly value: number }
  | { readonly kind: "identifiers" | "precision" | "invalid" };

/** @param name - Explicit locale choice. @returns Its decimal or grouping character. */
function numberSeparator(name: NonNullable<WorkbookNumberTextOptions["grouping"]>): string {
  return name === "comma" ? "," : name === "dot" ? "." : name === "space" ? " " : "";
}

/** @param options - Requested numeric spelling. @returns A parser shared by in-place conversion and split fields. */
export function workbookNumberTextParser(options: WorkbookNumberTextOptions = {}) {
  const decimal = numberSeparator(options.decimal ?? "dot");
  const grouping = numberSeparator(options.grouping ?? "none");
  if (decimal === grouping) throw new WorkbookError("invalid-input", "Choose different characters for the decimal and thousands separators.");

  /** @param raw - User-authored literal. @returns Native value or a stable preservation reason. */
  return function parse(raw: string): ParsedNumber {
    const text = raw.trim().replace(/[\u00a0\u202f]/gu, " ");
    const match = /^([+-]?)([^eE%]+)([eE][+-]?\d+)?(%)?$/u.exec(text);
    if (!match) return { kind: "invalid" };
    const sign = match[1]!, mantissa = match[2]!, exponent = match[3], percent = match[4];
    const [integer = "", fraction, extra] = mantissa.split(decimal);
    const groups = grouping ? integer.split(grouping) : [integer];
    if (extra !== undefined || groups.length > 1 && (!/^\d{1,3}$/u.test(groups[0]!) || groups.slice(1).some(group => !/^\d{3}$/u.test(group)))) {
      return { kind: "invalid" };
    }
    const whole = groups.join("");
    if (!/^\d*$/u.test(whole) || (fraction !== undefined && !/^\d*$/u.test(fraction)) || (!whole && !fraction)) return { kind: "invalid" };
    if (!options.convertLeadingZeros && /^0\d/u.test(whole)) return { kind: "identifiers" };
    const coefficient = sign + (whole || "0") + (fraction === undefined ? "" : "." + fraction);
    const literal = coefficient + (percent ? "e" + (Number(exponent?.slice(1) ?? 0) - 2) : exponent ?? "");
    const value = Number(literal);
    if ((!exponent && fraction === undefined && !percent && whole.replace(/^0+/u, "").length > 15)
      || !Number.isFinite(value) || !fitsExcelNumber(value, literal)) return { kind: "precision" };
    return { kind: "value", value: value === 0 ? 0 : value };
  };
}

/** @param source - Region of user-selected cells. @param options - Explicit number spelling.
 * @param reader - Current workbook inputs. @returns Bounded audit sample and exact value writes. */
export function planWorkbookNumberConversion(source: WorkbookRange, options: WorkbookNumberTextOptions, reader: WorkbookCleanupReader) {
  const { sheetId, startRow, endRow, startColumn, endColumn } = source;
  const parse = workbookNumberTextParser(options);
  const counts = { identifiers: 0, precision: 0, invalid: 0 };
  const writes: WorkbookCleanupWrite[] = [];
  const sample: WorkbookNumberConversionPreview["sample"][number][] = [];
  for (let row = startRow; row <= endRow; row++) {
    for (let column = startColumn; column <= endColumn; column++) {
      const address = { sheetId, row, column };
      const input = reader.input(address);
      if (input?.kind !== "value" || typeof input.value !== "string" || input.value.trim() === "") continue;
      const number = parse(input.value);
      if (number.kind !== "value") { counts[number.kind]++; continue; }
      writes.push({ address, input: { kind: "value", value: number.value } });
      if (sample.length < 12) sample.push({ address, before: input.value.slice(0, 300), after: number.value });
    }
  }
  const preview: WorkbookNumberConversionPreview = { kind: "convertTextToNumbers", source, output: source,
    converted: writes.length, ...counts, sample };
  return { preview, writes };
}
