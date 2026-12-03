import { copyWorkbookOutline, workbookOutlineHidden, workbookOutlineSpanAt, type WorkbookColumnAppearance, type WorkbookDimensionAxis } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { readXlsxOutlineMetadata } from "./metadata";
import { inferXlsxNativeFolds, readXlsxNativeOutline } from "./native";
import type { XlsxOutlineAttribution } from "./types";

/** @param root - Native worksheet. @param restrictions - Features requiring source preservation.
 * @returns Worksheet outline and any independently hidden details. */
export function readXlsxWorksheetOutline(root: Element, restrictions: Set<string>) {
  const axes = {};
  const manual: { -readonly [Axis in WorkbookDimensionAxis]?: XlsxOutlineAttribution[Axis] } = {};
  for (const axis of ["row", "column"] as const) {
    try {
      const native = readXlsxNativeOutline(root, axis);
      if (!native) continue;
      const attribution = readXlsxOutlineMetadata(root, axis, native);
      const collapsed = attribution?.folds ?? inferXlsxNativeFolds(axis, native);
      Object.assign(axes, { [axis]: { summaryBefore: native.summaryBefore, levels: native.levels, collapsed } });
      manual[axis] = attribution?.manual;
    } catch {
      restrictions.add("行列大纲包含暂未支持的隐藏标志或层级");
    }
  }
  return { outline: copyWorkbookOutline(axes), manual };
}

/** @param columns - Imported column geometry. @param model - Parsed outline and hidden attribution.
 * @returns Column appearance with hidden flags owned only by manual visibility. */
export function xlsxOutlineColumnAppearance(columns: readonly WorkbookColumnAppearance[], model: ReturnType<typeof readXlsxWorksheetOutline>):
  readonly WorkbookColumnAppearance[] {
  const folds = workbookOutlineHidden(model.outline?.column);
  if (!folds.length) return columns;
  const manual = model.manual.column ?? [];
  return columns.flatMap(column => {
    if (!column.hidden) return [column];
    const result: WorkbookColumnAppearance[] = [];
    for (let first = column.first; first <= column.last;) {
      const hidden = !workbookOutlineSpanAt(folds, first) || !!workbookOutlineSpanAt(manual, first);
      let last = first;
      while (last < column.last) {
        const following = !workbookOutlineSpanAt(folds, last + 1) || !!workbookOutlineSpanAt(manual, last + 1);
        if (following !== hidden) break;
        last++;
      }
      result.push({ ...column, first, last, hidden });
      first = last + 1;
    }
    return result;
  });
}
