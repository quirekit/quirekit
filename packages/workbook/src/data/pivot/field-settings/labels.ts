import type { WorkbookPivotValue } from "../types";
import type { WorkbookPivotLabelFilter } from "./types";

const captions = new Intl.Collator("zh-CN-u-co-pinyin", { sensitivity: "accent" });

/** @param value - Typed member from the pivot cache. @returns The caption used for member search and label filters. */
export function workbookPivotMemberCaption(value: WorkbookPivotValue): string {
  if (value === null) return "(空白)";
  return typeof value === "boolean" ? value ? "TRUE" : "FALSE" : String(value);
}

/** @param left - First typed member. @param right - Second typed member.
 * @param descending - Whether the nonblank groups are in reverse order.
 * @returns Comparison with blanks last and numbers ordered numerically. */
export function compareWorkbookPivotMembers(left: WorkbookPivotValue, right: WorkbookPivotValue, descending = false): number {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  const kinds = { number: 0, string: 1, boolean: 2 } as const;
  const differentType = kinds[typeof left as keyof typeof kinds] - kinds[typeof right as keyof typeof kinds];
  const compared = differentType || (typeof left === "number" && typeof right === "number" ? left - right
    : captions.compare(workbookPivotMemberCaption(left), workbookPivotMemberCaption(right)));
  return descending ? -compared : compared;
}

/** @param filter - Checked caption filter with literal text operands.
 * @returns A predicate on the display caption which does not coerce numeric-looking text. */
export function compileWorkbookPivotLabelFilter({ operator, first, second }: WorkbookPivotLabelFilter): (item: WorkbookPivotValue) => boolean {
  const folded = first.toUpperCase();
  return item => {
    const caption = workbookPivotMemberCaption(item);
    switch (operator) {
      case "beginsWith": return caption.toUpperCase().startsWith(folded);
      case "notBeginsWith": return !caption.toUpperCase().startsWith(folded);
      case "endsWith": return caption.toUpperCase().endsWith(folded);
      case "notEndsWith": return !caption.toUpperCase().endsWith(folded);
      case "contains": return caption.toUpperCase().includes(folded);
      case "notContains": return !caption.toUpperCase().includes(folded);
      case "equal": return captions.compare(caption, first) === 0;
      case "notEqual": return captions.compare(caption, first) !== 0;
      case "greaterThan": return captions.compare(caption, first) > 0;
      case "greaterThanOrEqual": return captions.compare(caption, first) >= 0;
      case "lessThan": return captions.compare(caption, first) < 0;
      case "lessThanOrEqual": return captions.compare(caption, first) <= 0;
      case "between": return captions.compare(caption, first) >= 0 && captions.compare(caption, second!) <= 0;
      case "notBetween": return captions.compare(caption, first) < 0 || captions.compare(caption, second!) > 0;
    }
  };
}
