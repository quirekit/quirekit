import type { Element } from "@xmldom/xmldom";
import { maximumWorkbookPivotCells, workbookPivotKey, type WorkbookPivotCache, type WorkbookPivotResolvedMemberField,
  type WorkbookPivotValue } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { pivotChild, pivotMembers } from "../xml";
import { readPivotValue, writePivotValue } from "./values";

/** @param fields - Native cache fields. @param names - Decoded cache field names. @param shared - Raw shared items.
 * @param cache - Source field count and calendar. @returns Validated discrete groups in native field order. */
export function readXlsxPivotMemberFields(fields: readonly Element[], names: readonly string[],
  shared: readonly (readonly WorkbookPivotValue[])[], cache: WorkbookPivotCache): ReadonlyMap<number, WorkbookPivotResolvedMemberField> {
  const result = new Map<number, WorkbookPivotResolvedMemberField>();
  const sources = new Set<number>();
  let remaining = maximumWorkbookPivotCells;
  for (const [field, node] of fields.entries()) {
    const group = child(node, "fieldGroup");
    const discrete = group && child(group, "discretePr");
    if (!group || !discrete) continue;
    const base = readIndex(group, "base");
    const parent = readIndex(group, "par");
    const itemsNode = child(group, "groupItems");
    if (field < cache.fields.length || base === undefined || base >= cache.fields.length
      || group.hasAttribute("par") && parent === undefined
      || !hasKnownAttributes(group, ["base", "par"]) || !hasKnownChildren(group, ["discretePr", "groupItems"])
      || !hasKnownAttributes(discrete, ["count"]) || !itemsNode || !hasKnownAttributes(itemsNode, ["count"])) {
      throw new Error("数据透视表包含未映射的手工分组结构。");
    }
    const sourceItems = shared[base]!;
    const entries = pivotMembers(discrete, "x");
    const childrenOfItems = children(itemsNode);
    remaining -= sourceItems.length;
    if (remaining < 0 || entries.length !== sourceItems.length || !childrenOfItems.length
      || childrenOfItems.length > sourceItems.length
      || itemsNode.hasAttribute("count") && readIndex(itemsNode, "count") !== childrenOfItems.length) {
      throw new Error("自定义分组无法映射到其原始字段成员。");
    }
    const items = childrenOfItems.map(item => readPivotValue(item, cache.dateSystem));
    const mapping = entries.map(entry => {
      const ordinal = readIndex(entry, "v");
      if (ordinal === undefined || ordinal >= items.length || !hasKnownAttributes(entry, ["v"]) || !hasKnownChildren(entry, [])) {
        throw new Error("自定义分组引用了不存在的成员。");
      }
      return ordinal;
    });
    if (new Set(mapping).size !== items.length || new Set(items.map(workbookPivotKey)).size !== items.length) {
      throw new Error("自定义分组的缓存成员未形成唯一映射。");
    }
    sources.add(base);
    result.set(field, { field, sourceField: base, memberLevel: 0, parent, name: names[field]!, sourceItems, mapping, items });
  }
  // Native field indexes need not be in level order. Follow the real field's parent links.
  for (const base of sources) {
    const root = child(fields[base]!, "fieldGroup");
    if (!root || root.hasAttribute("base") && readIndex(root, "base") !== base
      || !hasKnownAttributes(root, ["par", "base"]) || !hasKnownChildren(root, [])) {
      throw new Error("数据透视表包含未映射的手工分组来源。");
    }
    let index = readIndex(root, "par");
    let prior: WorkbookPivotResolvedMemberField | undefined;
    while (index !== undefined) {
      const level = result.get(index);
      if (!level || level.sourceField !== base || level.memberLevel > 0) {
        throw new Error("数据透视表包含无效的多层手工分组链接。");
      }
      if (prior) verifyXlsxPivotMemberParent(prior, level);
      result.set(index, { ...level, memberLevel: (prior?.memberLevel ?? 0) + 1 });
      prior = result.get(index);
      index = level.parent;
    }
  }
  if ([...result.values()].some(level => !level.memberLevel)) {
    throw new Error("数据透视表包含未连接的手工分组字段。");
  }
  return result;
}

/** @param child - Level closer to the source. @param parent - The next outer level over the same raw items. */
function verifyXlsxPivotMemberParent(child: WorkbookPivotResolvedMemberField, parent: WorkbookPivotResolvedMemberField): void {
  const parents = new Map<number, number>();
  child.mapping.forEach((item, index) => {
    const next = parent.mapping[index]!;
    const prior = parents.get(item);
    if (prior !== undefined && prior !== next) throw new Error("手工分组的下层成员分散在不同的上层组中。");
    parents.set(item, next);
  });
}

/** @param field - Generated cache field. @param level - Resolved member ordinals. @param epoch - Calendar of the raw column.
 * @returns Group item indexes used by its PivotTable definition. */
export function writeXlsxPivotMemberField(field: Element, level: WorkbookPivotResolvedMemberField, epoch: WorkbookPivotCache["dateSystem"]):
ReadonlyMap<string, number> {
  const group = pivotChild(field, "fieldGroup", { base: level.sourceField, par: level.parent });
  const discrete = pivotChild(group, "discretePr", { count: level.mapping.length });
  for (const ordinal of level.mapping) pivotChild(discrete, "x", { v: ordinal });
  const items = pivotChild(group, "groupItems", { count: level.items.length });
  level.items.forEach(value => writePivotValue(items, value, epoch));
  return new Map(level.items.map((value, index) => [workbookPivotKey(value), index]));
}
