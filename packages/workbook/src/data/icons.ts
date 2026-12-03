import { WorkbookError } from "../model/error";
import { validateWorkbookRange, workbookTransactionCellLimit } from "../model/range";
import type { WorkbookRange } from "../model/types";
import { workbookConditionalIconSetSizes } from "../presentation/conditional/icon-set-presets";
import type { WorkbookConditionalIconIdentity } from "../presentation/conditional/types";
import type { WorkbookIconChoice, WorkbookIconFilterRule } from "./types";

/** Number of glyphs plus the absence of a glyph. */
export const maximumWorkbookFilterIcons = Object.values(workbookConditionalIconSetSizes).reduce<number>((sum, size) => sum + size, 1);

/** @param icon - Candidate glyph identity. @returns Whether its set and index describe a supported glyph. */
export function isWorkbookIconIdentity(icon: unknown): icon is WorkbookConditionalIconIdentity {
  if (!icon || typeof icon !== "object" || !("set" in icon) || !("index" in icon)) return false;
  const { set, index } = icon;
  return typeof set === "string" && Object.hasOwn(workbookConditionalIconSetSizes, set) && typeof index === "number"
    && Number.isInteger(index) && index >= 0 && index < workbookConditionalIconSetSizes[set as WorkbookConditionalIconIdentity["set"]];
}

/** @param icon - Glyph or null for no icon. @returns A stable value for comparisons and selection controls. */
export function workbookIconKey(icon: WorkbookConditionalIconIdentity | null): string {
  return icon ? `${icon.set}:${icon.index}` : "none";
}

/** @param icon - Validated glyph identity or null. @returns An immutable copy independent of the display options. */
export function copyWorkbookIcon(icon: WorkbookConditionalIconIdentity | null): WorkbookConditionalIconIdentity | null {
  return icon && Object.freeze({ set: icon.set, index: icon.index });
}

/** @param left - First glyph. @param right - Second glyph. @returns Order for the palette and saved criteria. */
function compareIcons(left: WorkbookConditionalIconIdentity | null, right: WorkbookConditionalIconIdentity | null): number {
  return Number(left !== null) - Number(right !== null) || workbookIconKey(left).localeCompare(workbookIconKey(right));
}

/** @param rule - Column selection. @returns A validated set of distinct icons. */
export function copyWorkbookIconFilterRule(rule: WorkbookIconFilterRule): WorkbookIconFilterRule {
  const { icons } = rule;
  if (!Array.isArray(icons) || !icons.length || icons.length > maximumWorkbookFilterIcons
    || Array.from(icons).some(icon => icon !== null && !isWorkbookIconIdentity(icon))) {
    throw new WorkbookError("invalid-input", "Choose one or more valid conditional icons. Use null to match no icon.");
  }
  const unique = new Map(icons.map(icon => [workbookIconKey(icon), copyWorkbookIcon(icon)]));
  return Object.freeze({ kind: "icon", icons: Object.freeze([...unique.values()].sort(compareIcons)) });
}

/** @param range - One sort or filter lane with any heading already excluded. @param read - Glyph or null for no glyph, undefined for an excluded position.
 * @param axis - Record axis. @returns Distinct displayed icons and their sample counts. */
export function readWorkbookIconChoices(range: WorkbookRange, read: (index: number) => WorkbookConditionalIconIdentity | null | undefined,
  axis: "row" | "column" = "row"): readonly WorkbookIconChoice[] {
  validateWorkbookRange(range);
  const across = axis === "column";
  if (across ? range.startRow !== range.endRow : range.startColumn !== range.endColumn) {
    throw new WorkbookError("invalid-input", across ? "选择一行数据以读取图标。" : "选择一列数据以读取图标。");
  }
  const first = across ? range.startColumn : range.startRow, last = across ? range.endColumn : range.endRow;
  if (last - first + 1 > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "取样范围过大，请缩小范围。");
  const counts = new Map<string, { icon: WorkbookConditionalIconIdentity | null; count: number }>();
  for (let index = first; index <= last; index++) {
    const icon = read(index);
    if (icon === undefined) continue;
    const key = workbookIconKey(icon);
    const option = counts.get(key);
    if (option) option.count++;
    else counts.set(key, { icon: copyWorkbookIcon(icon), count: 1 });
  }
  return [...counts.values()].sort((a, b) => compareIcons(a.icon, b.icon));
}
