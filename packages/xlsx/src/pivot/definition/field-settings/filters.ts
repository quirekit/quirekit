import type { Element } from "@xmldom/xmldom";
import { isWorkbookPivotMeasureFilter, workbookPivotAxisFieldRef, type WorkbookPivotFieldSettings,
  type WorkbookPivotLabelFilter, type WorkbookPivotMeasureFilter, type WorkbookPivotValue } from "@quirekit/workbook";
import { hasKnownAttributes } from "../../../opc/shape";
import { child, readIndex } from "../../../opc/xml";
import { encodeXlsxText } from "../../../worksheet/text";
import type { XlsxPivotCache } from "../../types";
import { pivotChild, pivotMembers } from "../../xml";
import { captionComparisons, nativeCaptionTypes, readXlsxPivotCaptionFilter } from "./caption";
import { readXlsxPivotFilterColumn, unsupportedXlsxPivotFilter, writeXlsxPivotComparisons, writeXlsxPivotFilterColumn } from "./comparison";
import { isXlsxPivotMeasureFilter, readXlsxPivotMeasureFilter, writeXlsxPivotMeasureFilter, xlsxPivotMeasureFilterType } from "./measure";
import type { XlsxPivotFieldPreferences } from "./types";

const filterAttributes = ["type", "fld", "id", "evalOrder"] as const;

/** @param root - Native definition. @param axis - Row and column field indices.
 * @param preferences - Orders and choice indices in native field coordinates.
 * @param shared - Shared items after resolving native group aliases. @param cache - Native-to-source field mapping.
 * @param measureCount - Number of data-field slots. @returns Editable settings in workbench coordinates. */
export function readXlsxPivotAxisSettings(root: Element, axis: readonly number[], preferences: ReadonlyMap<number, XlsxPivotFieldPreferences>,
  shared: readonly (readonly WorkbookPivotValue[])[], cache: XlsxPivotCache, measureCount: number): readonly WorkbookPivotFieldSettings[] {
  const list = child(root, "filters");
  if (list && !hasKnownAttributes(list, ["count"])) throw unsupportedXlsxPivotFilter();
  const labels = new Map<number, WorkbookPivotLabelFilter>();
  const measured = new Map<number, { order: number | undefined; filter: WorkbookPivotMeasureFilter }>();
  const ids = new Set<number>();
  for (const entry of pivotMembers(list, "filter")) {
    const field = readIndex(entry, "fld");
    const id = readIndex(entry, "id");
    const order = readIndex(entry, "evalOrder");
    const type = entry.getAttribute("type") ?? "";
    const caption = nativeCaptionTypes.get(type);
    const numeric = isXlsxPivotMeasureFilter(type);
    const extra = caption ? ["stringValue1", "stringValue2"] : ["iMeasureFld"];
    if (field === undefined || !axis.includes(field) || id === undefined || ids.has(id)
      || labels.has(field) || measured.has(field) || preferences.get(field)?.members
      || !hasKnownAttributes(entry, [...filterAttributes, ...extra])
      || order === undefined && !["", "-1"].includes(entry.getAttribute("evalOrder") ?? "")) throw unsupportedXlsxPivotFilter();
    ids.add(id);
    if (caption) {
      labels.set(field, readXlsxPivotCaptionFilter(entry, caption));
      continue;
    }
    const measure = readIndex(entry, "iMeasureFld");
    if (!numeric || measure === undefined || measure >= measureCount || preferences.get(field)?.measureFilter === false) throw unsupportedXlsxPivotFilter();
    measured.set(field, { order, filter: readXlsxPivotMeasureFilter(readXlsxPivotFilterColumn(entry), type, measure) });
  }

  // Native manual members live on the field even if it is outside the layout.
  // Conditional filters use only the axes. Their explicit order is preserved when present.
  const fields = new Map<number, WorkbookPivotFieldSettings>();
  for (const field of new Set([...axis, ...preferences.keys()])) {
    const preference = preferences.get(field);
    const selection = preference?.members;
    const filter = measured.get(field)?.filter ?? labels.get(field) ?? (selection && { kind: "members" as const,
      mode: selection.mode, items: selection.ordinals.map(index => shared[field]![index]!) });
    const sort = preference?.sort;
    if (preference?.measureFilter && !measured.has(field) || typeof sort === "object" && sort.measure >= measureCount) throw unsupportedXlsxPivotFilter();
    if (sort || filter) fields.set(field, { ...workbookPivotAxisFieldRef(field, cache.dateFields.get(field), cache.memberFields.get(field)), filter, sort });
  }
  const numeric = [...measured];
  if (numeric.every(([, entry]) => entry.order !== undefined)) numeric.sort((a, b) => a[1].order! - b[1].order!);
  return [...[...fields].flatMap(([field, entry]) => measured.has(field) ? [] : [entry]),
    ...numeric.map(([field]) => fields.get(field)!)];
}

/** @param root - PivotTable definition. @param settings - Field settings mapped to native fields. */
export function writeXlsxPivotFilters(root: Element, settings: readonly WorkbookPivotFieldSettings[] = []): void {
  const entries = settings.flatMap(({ field, filter }) => filter && filter.kind !== "members" ? [{ field, filter }] : []);
  if (!entries.length) return;
  const list = pivotChild(root, "filters", { count: entries.length });
  let order = 0;
  entries.forEach(({ field, filter }, id) => {
    if (isWorkbookPivotMeasureFilter(filter)) {
      const entry = pivotChild(list, "filter", { fld: field, type: xlsxPivotMeasureFilterType(filter),
        id, evalOrder: order++, iMeasureFld: filter.measure });
      writeXlsxPivotMeasureFilter(writeXlsxPivotFilterColumn(entry), filter);
      return;
    }
    const { operator, first, second } = filter;
    const type = "caption" + operator[0]!.toUpperCase() + operator.slice(1);
    const entry = pivotChild(list, "filter", { fld: field, type, id, evalOrder: -1,
      stringValue1: encodeXlsxText(first), stringValue2: second === undefined ? undefined : encodeXlsxText(second) });
    writeXlsxPivotComparisons(writeXlsxPivotFilterColumn(entry), captionComparisons(filter), operator === "between");
  });
}
