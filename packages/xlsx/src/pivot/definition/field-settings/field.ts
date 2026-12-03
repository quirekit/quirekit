import type { Element } from "@xmldom/xmldom";
import { workbookPivotKey, type WorkbookPivotFieldSort, type WorkbookPivotMemberFilter } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../../opc/shape";
import { child, readIndex } from "../../../opc/xml";
import { pivotChild, pivotMembers } from "../../xml";
import { readXlsxPivotFlag } from "../extension";
import type { XlsxPivotFieldPreferences } from "./types";

const valuesFieldIndex = "4294967294";

/** @param node - One native axis field. @param ordinals - References stored in its item list.
 * @param hidden - Shared item references excluded by the field.
 * @returns Native preferences before mapping fields and members into the workbook. */
export function readXlsxPivotFieldSettings(node: Element, ordinals: readonly number[], hidden: ReadonlySet<number>): XlsxPivotFieldPreferences {
  const sortType = node.getAttribute("sortType");
  const sort = sortType === "ascending" ? "asc" : sortType === "descending" ? "desc" : undefined;
  const includeNew = readXlsxPivotFlag(node, "includeNewItemsInFilter") === true;
  const hideNew = readXlsxPivotFlag(node, "hideNewItems") === true;
  if (sortType && sortType !== "manual" && !sort || includeNew && hideNew) throw new Error("数据透视表含未支持的筛选或排序设置。");
  const mode: WorkbookPivotMemberFilter["mode"] = includeNew ? "exclude" : "include";
  const members = hidden.size || hideNew ? { mode, ordinals: ordinals.filter(index => hidden.has(index) === includeNew) } : undefined;
  const scope = child(node, "autoSortScope");
  if (scope && !sort) throw new Error("数据透视表缺少按值排序方向。");
  return {
    sort: scope ? { direction: sort!, measure: readMeasureSortScope(scope) } : sort,
    members, measureFilter: readXlsxPivotFlag(node, "measureFilter")
  };
}

/** @param scope - Native value sort area. @returns The data-field slot used across the entire other axis. */
function readMeasureSortScope(scope: Element): number {
  const area = child(scope, "pivotArea");
  const refs = area && child(area, "references");
  const references = pivotMembers(refs, "reference");
  const reference = references[0];
  const choices = pivotMembers(reference, "x");
  const choice = choices[0];
  const measure = readIndex(choice, "v");
  if (!area || !refs || !reference || !choice || measure === undefined || references.length !== 1 || choices.length !== 1
    || !hasKnownAttributes(scope, []) || !hasKnownChildren(scope, ["pivotArea"])
    || !hasKnownAttributes(area, ["fieldPosition"])
    || area.hasAttribute("fieldPosition") && readIndex(area, "fieldPosition") !== 0
    || !hasKnownChildren(area, ["references"]) || !hasKnownAttributes(refs, ["count"])
    || !hasKnownAttributes(reference, ["field", "selected", "count"]) || reference.getAttribute("field") !== valuesFieldIndex
    || readXlsxPivotFlag(reference, "selected") !== false
    || !hasKnownAttributes(choice, ["v"]) || !hasKnownChildren(choice, [])) {
    throw new Error("数据透视表使用了未支持的按值排序范围。");
  }
  return measure;
}

/** @param field - Native field. @param sort - Optional label or measure order. */
export function writeXlsxPivotSortScope(field: Element, sort: WorkbookPivotFieldSort | undefined): void {
  if (typeof sort !== "object") return;
  const area = pivotChild(pivotChild(field, "autoSortScope"), "pivotArea", { fieldPosition: 0 });
  const refs = pivotChild(area, "references", { count: 1 });
  const ref = pivotChild(refs, "reference", { field: valuesFieldIndex, count: 1, selected: false });
  pivotChild(ref, "x", { v: sort.measure });
}

/** @param filter - Manual selection for this field. @returns Predicate on the keys written to the native cache. */
export function xlsxPivotMemberHidden(filter: WorkbookPivotMemberFilter | undefined): (key: string) => boolean {
  if (!filter) return () => false;
  const keys = new Set(filter.items.map(workbookPivotKey));
  return key => keys.has(key) === (filter.mode === "exclude");
}
