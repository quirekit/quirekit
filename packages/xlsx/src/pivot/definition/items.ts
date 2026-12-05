import type { Element } from "@xmldom/xmldom";
import { workbookPivotAggregates, workbookPivotKey, workbookPivotValuesAxis, type WorkbookPivotAxisEntry, type WorkbookPivotLayout, type WorkbookPivotPlan,
  type WorkbookPivotGroup, type WorkbookPivotSubtotal, type WorkbookPivotValue } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, isTrue, readIndex } from "../../opc/xml";
import { decodeXlsxText } from "../../worksheet/text";
import { pivotMembers } from "../xml";
import { readXlsxPivotFlag } from "./extension";
import { readXlsxPivotFieldSettings } from "./field-settings/field";
import { nativePivotFunctions, nativePivotSubtotalType } from "./functions";

const flags = workbookPivotAggregates.map(aggregate => nativePivotFunctions[aggregate].flag);
const calculatedDrag = ["dragToCol", "dragToPage", "dragToRow"] as const;

/** @param root - Native definition. @param shared - Typed shared items by field.
 * @param axes - Expected axis of grouped source fields. @param measures - Expected numeric summary fields.
 * @param sourceWidth - Number of raw fields before generated groups and calculations.
 * @param memberFields - Only generated manual group fields admit report-specific item captions.
 * @param calculatedFields - Native computed fields available only to the values area.
 * @returns Cache indices, applied captions, field settings, folded members, subtotals and row separators. */
export function checkPivotFieldItems(root: Element, shared: readonly (readonly WorkbookPivotValue[])[],
  axes: ReadonlyMap<number, string>, measures: ReadonlySet<number>, memberFields: ReadonlySet<number>,
  calculatedFields: ReadonlyMap<number, unknown>, sourceWidth: number) {
  const fields = pivotMembers(child(root, "pivotFields"), "pivotField");
  if (fields.length !== shared.length) throw new Error("数据透视表字段与缓存不一致。");
  const subtotals: WorkbookPivotSubtotal[] = [];
  const displayed = [...shared];
  const folded = new Map<number, readonly number[]>();
  const blankFields = new Set<number>();
  const axisSettings = new Map<number, ReturnType<typeof readXlsxPivotFieldSettings>>();
  const items = fields.map((field, index) => {
    const axis = axes.get(index);
    const grouped = axis === "axisRow" || axis === "axisCol";
    const source = axis === undefined && index < sourceWidth;
    const mayRename = grouped && memberFields.has(index);
    const measure = measures.has(index);
    const calculated = calculatedFields.has(index);
    const defaultSubtotal = field.getAttribute("defaultSubtotal");
    const custom = workbookPivotAggregates.filter(aggregate => isTrue(field.getAttribute(nativePivotFunctions[aggregate].flag)));
    if ((field.getAttribute("axis") || undefined) !== axis || isTrue(field.getAttribute("dataField")) !== measure
      || !hasKnownChildren(field, ["items", "extLst", ...(grouped ? ["autoSortScope"] : [])])
      || !hasKnownAttributes(field, ["axis", "dataField", "showAll", "defaultSubtotal", "compact", "sortType", "outline", "subtotalTop", "insertBlankRow",
        ...flags, ...(grouped || source ? ["includeNewItemsInFilter", "hideNewItems"] : []), ...(grouped ? ["measureFilter"] : []),
        ...(axis === "axisPage" ? ["multipleItemSelectionAllowed"] : []), ...(calculated ? calculatedDrag : [])])
      || calculated && (axis !== undefined || calculatedDrag.some(name => !["", "0", "false"].includes(field.getAttribute(name) ?? "")))
      || ["defaultSubtotal", "compact", "outline", "subtotalTop", ...flags].some(name => !["", "0", "1", "false", "true"].includes(field.getAttribute(name) ?? ""))
      || custom.length > 1 || custom.length && !grouped) {
      throw new Error("数据透视表含未支持的字段小计、分组或格式。");
    }
    if (readXlsxPivotFlag(field, "insertBlankRow") === true) {
      if (calculated) throw new Error("透视表计算字段不能独立设置组后空行。");
      blankFields.add(index);
    }
    const subtotal = custom[0] ?? ((grouped || measure && !axis) && !["0", "false"].includes(defaultSubtotal ?? "") ? "automatic" : undefined);
    const members = pivotMembers(child(field, "items"), "item");
    let foundSubtotal = false;
    const closed: number[] = [];
    const hidden = new Set<number>();
    let aliases: WorkbookPivotValue[] | undefined;
    const ordinals = members.flatMap(entry => {
      const type = entry.getAttribute("t") || "data";
      // WPS ends even an unplaced source field's list with a default item. It has no source record or summary slot.
      if ((subtotal && type === nativePivotSubtotalType(subtotal) || source && type === "default") && !foundSubtotal
        && hasKnownAttributes(entry, ["t"]) && hasKnownChildren(entry, [])) {
        foundSubtotal = true;
        return [];
      }
      const id = readIndex(entry, "x");
      if (type !== "data" || foundSubtotal || id === undefined || id >= shared[index]!.length
        || !hasKnownAttributes(entry, ["x", "t", ...(grouped ? ["sd", "h"] : source ? ["h"] : []), ...(mayRename ? ["n"] : [])]) || !hasKnownChildren(entry, [])) {
        throw new Error("数据透视表含未支持的缓存成员。");
      }
      if (entry.hasAttribute("n")) {
        aliases ??= [...shared[index]!];
        aliases[id] = decodeXlsxText(entry.getAttribute("n")!);
      }
      if (readXlsxPivotFlag(entry, "sd") === false) closed.push(id);
      if (readXlsxPivotFlag(entry, "h") === true) hidden.add(id);
      return [id];
    });
    if (subtotal && !foundSubtotal && (members.length || custom.length)) throw new Error("数据透视表缺少所声明的小计项。");
    if (grouped && subtotal) subtotals.push({ field: index, aggregate: subtotal });
    if (grouped) axisSettings.set(index, readXlsxPivotFieldSettings(field, ordinals, hidden));
    if (source && (hidden.size || field.hasAttribute("hideNewItems") || field.hasAttribute("includeNewItemsInFilter"))) {
      const { members: selection } = readXlsxPivotFieldSettings(field, ordinals, hidden);
      if (selection && (ordinals.length !== shared[index]!.length || new Set(ordinals).size !== ordinals.length)) {
        throw new Error("数据透视表的源字段筛选没有覆盖完整的缓存成员。");
      }
      if (selection) axisSettings.set(index, { members: selection });
    }
    if (aliases) displayed[index] = aliases;
    if (closed.length) folded.set(index, closed);
    return ordinals;
  });
  return { items, subtotals, displayed, folded, blankFields, axisSettings };
}

/** @param group - One native axis prefix. @param position - Synthetic measure boundary.
 * @returns Its slot when the prefix actually includes the measure item. */
export function pivotAxisMeasureMarker(group: WorkbookPivotGroup, position: number | undefined): number | undefined {
  if (position !== undefined && (position < group.items.length || !(group.subtotal || group.heading || group.collapsed || group.blank))) return position;
}

/** @param root - Native definition. @param plan - Recomputed output. @param layout - Supported axis definitions.
 * @param items - Pivot ordinals. @param shared - Typed cached data indexed by source field. */
export function checkPivotLayoutItems(root: Element, plan: WorkbookPivotPlan, layout: WorkbookPivotLayout,
  items: readonly (readonly number[])[], shared: readonly (readonly WorkbookPivotValue[])[]): void {
  const { rowFields, columnFields, values } = layout;
  const placement = workbookPivotValuesAxis(layout);
  const rowMeasure = placement.axis === "row" && values.length > 1 ? placement.position : undefined;
  const columnMeasure = placement.axis === "column" && values.length > 1 ? placement.position : undefined;
  const top = layout.reportLayout !== undefined && layout.reportLayout.form !== "tabular";
  checkAxisItems(child(root, "rowItems"), rowFields, plan.rowEntries, rowMeasure, items, shared, top);
  checkAxisItems(child(root, "colItems"), columnFields, plan.columnEntries, columnMeasure, items, shared);
}

/** @param node - Axis item container. @param fields - Grouping fields. @param slots - Expected display order.
 * @param position - Optional measure field boundary. @param items - Pivot field ordinals. @param shared - Source cache.
 * @param top - WPS can encode a leading subtotal as a data item ending at the parent depth. */
function checkAxisItems(node: Element | undefined, fields: readonly number[], slots: readonly WorkbookPivotAxisEntry[], position: number | undefined,
  items: readonly (readonly number[])[], shared: readonly (readonly WorkbookPivotValue[])[], top = false): void {
  const entries = pivotMembers(node, "i");
  const empty = !fields.length && position === undefined;
  if (empty && entries.length === 1 && hasKnownAttributes(entries[0]!, []) && hasKnownChildren(entries[0]!, [])) return;
  if (entries.length !== (empty ? 0 : slots.length)) throw new Error("数据透视表的轴项目与报告范围不一致。");
  let prior: number[] = [];
  entries.forEach((entry, index) => {
    const { group, measure = 0 } = slots[index]!;
    const members = pivotMembers(entry, "x");
    const repeat = entry.hasAttribute("r") ? readIndex(entry, "r") : 0;
    const type = entry.getAttribute("t") || "data";
    const expected = group.total ? "grand" : group.blank ? "blank" : group.subtotal ? nativePivotSubtotalType(group.subtotal) : "data";
    // Some producers omit the measure ordinal for grand totals. The checked slot order
    // already separates this terminal block from details and fixes the measure position.
    const nativeMeasure = entry.hasAttribute("i") ? readIndex(entry, "i") : group.total ? measure : 0;
    if (!hasKnownAttributes(entry, ["t", "r", "i"]) || type !== expected && !(top && group.subtotal && type === "data")
      || nativeMeasure !== measure || repeat === undefined || repeat > prior.length
      || members.some(member => !hasKnownAttributes(member, ["v"]) || !hasKnownChildren(member, [])
        || member.hasAttribute("v") && readIndex(member, "v") === undefined)) {
      throw new Error("数据透视表含未支持的项目、小计或合计。");
    }
    if (group.total) return;
    const ordinals = [...prior.slice(0, repeat), ...members.map(member => readIndex(member, "v") ?? 0)];
    prior = ordinals;
    // A measure-only axis can store the only item in the validated i attribute.
    if (!fields.length && position === 0 && !ordinals.length) return;
    const marker = pivotAxisMeasureMarker(group, position);
    if (ordinals.length !== group.items.length + Number(marker !== undefined) || marker !== undefined && ordinals[marker] !== measure
      || !fields.slice(0, group.items.length).every((field, offset) => {
        const slot = offset + Number(marker !== undefined && marker <= offset);
        const item = shared[field]?.[items[field]?.[ordinals[slot]!] ?? -1];
        return item !== undefined && workbookPivotKey(item) === workbookPivotKey(group.items[offset]!);
      })) throw new Error("数据透视表的项目顺序与缓存记录不一致。");
  });
}
