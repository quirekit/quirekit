import type { Element } from "@xmldom/xmldom";
import { workbookPivotKey, workbookPivotNumberItemCount, workbookPivotNumberSources,
  type WorkbookPivotCache, type WorkbookPivotResolvedNumberField } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { pivotChild } from "../xml";
import { readPivotRangeAutomatic } from "./groups";
import { readPivotValue, writePivotValue } from "./values";

const finiteNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u;

/** @param range - Native range element. @param key - Numeric attribute name.
 * @param fallback - Value admitted when omitted. @returns A finite number. */
function readGroupNumber(range: Element, key: string, fallback?: number): number {
  if (!range.hasAttribute(key) && fallback !== undefined) return fallback;
  const text = range.getAttribute(key)?.trim() ?? "";
  const value = Number(text);
  if (!finiteNumber.test(text) || !Number.isFinite(value)) throw new Error("数值分组使用了无效的边界或步长。");
  return value;
}

/** @param field - Original cache field. @param index - Native index in the cache.
 * @param cache - Last refreshed source values. @returns This field's numeric range when present. */
export function readXlsxPivotNumberField(field: Element, index: number, cache: WorkbookPivotCache): WorkbookPivotResolvedNumberField | undefined {
  const group = child(field, "fieldGroup");
  const range = group && child(group, "rangePr");
  if (!group || !range || range.hasAttribute("groupBy") && range.getAttribute("groupBy") !== "range") return undefined;
  const source = workbookPivotNumberSources(cache).get(index);
  const values = child(group, "groupItems");
  if (!source || group.hasAttribute("base") && readIndex(group, "base") !== index || !values
    || !hasKnownAttributes(group, ["base"]) || !hasKnownChildren(group, ["rangePr", "groupItems"])
    || !hasKnownAttributes(range, ["groupBy", "startNum", "endNum", "autoStart", "autoEnd", "groupInterval"]) || !hasKnownChildren(range, [])
    || !hasKnownAttributes(values, ["count"])) throw new Error("数据透视表使用了未映射的数值分组。");
  const autoStart = readPivotRangeAutomatic(range, "autoStart"), autoEnd = readPivotRangeAutomatic(range, "autoEnd");
  const start = readGroupNumber(range, "startNum", autoStart ? source.minimum : undefined);
  const end = readGroupNumber(range, "endNum", autoEnd ? source.maximum : undefined);
  const interval = readGroupNumber(range, "groupInterval", 1);
  const members = children(values);
  if (autoStart && start !== source.minimum || autoEnd && end !== source.maximum
    || members.length !== workbookPivotNumberItemCount(start, end, interval)
    || values.hasAttribute("count") && readIndex(values, "count") !== members.length) {
    throw new Error("数值分组的成员与缓存边界不一致。");
  }
  const items = members.map(member => {
    const label = readPivotValue(member);
    if (typeof label !== "string" || !label) throw new Error("数值分组使用了未映射的标签。");
    return label;
  });
  if (new Set(items.map(workbookPivotKey)).size !== items.length) throw new Error("数值分组标签不唯一。");
  return { field: index, start, end, interval, autoStart, autoEnd, items,
    integer: source.integer && [start, end, interval].every(Number.isSafeInteger) };
}

/** @param field - Original cache field. @param level - Planned numeric intervals.
 * @returns Native item ordinals for use by every active view of the range. */
export function writeXlsxPivotNumberField(field: Element, level: WorkbookPivotResolvedNumberField): ReadonlyMap<string, number> {
  const group = pivotChild(field, "fieldGroup", { base: level.field });
  pivotChild(group, "rangePr", { groupBy: "range", startNum: level.start, endNum: level.end, groupInterval: level.interval,
    autoStart: level.autoStart ? undefined : false, autoEnd: level.autoEnd ? undefined : false });
  const items = pivotChild(group, "groupItems", { count: level.items.length });
  level.items.forEach(value => writePivotValue(items, value));
  return new Map(level.items.map((value, index) => [workbookPivotKey(value), index]));
}
