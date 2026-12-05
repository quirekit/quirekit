import { checkWorkbookPivotSource, copyWorkbookPivotCache, maximumWorkbookPivotAxisFields, maximumWorkbookPivotCalculatedFields, maximumWorkbookPivotCells,
  isWorkbookClockFormat, isWorkbookClockSerial, parseWorkbookRange, sourceWorkbookCellAppearance,
  type WorkbookAppearance, type WorkbookSession } from "@quirekit/workbook";
import { readRelationships, relationshipsPath } from "../../opc/relationships";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, parsePart, readIndex, relationshipNs, rootOf, spreadNs } from "../../opc/xml";
import { builtinNumberFormats } from "../../styles/numbers";
import { decodeXlsxText } from "../../worksheet/text";
import type { XlsxPivotCache } from "../types";
import { pivotMembers, pivotRoles } from "../xml";
import { readXlsxSlicerPivotCacheId } from "../slicer/xml";
import { readXlsxPivotCalculatedFields } from "./calculated";
import { readXlsxPivotDateField } from "./dates";
import { readXlsxPivotMemberFields } from "./members";
import { readXlsxPivotNumberField } from "./numbers";
import { readPivotValue } from "./values";

/** @param parts - Immutable input package. @param path - Cache definition owner.
 * @param sheets - Workbook worksheet IDs indexed by folded names. @param dateSystem - Calendar for typed date records.
 * @param appearance - Imported effective formats for source clock fields whose cache uses a real calendar date.
 * @returns Canonical cache and the owned part paths. */
export function readXlsxPivotCache(parts: Readonly<Record<string, Uint8Array>>, path: string, sheets: ReadonlyMap<string, string>,
  dateSystem: WorkbookSession["dateSystem"], appearance: WorkbookAppearance) {
  const root = rootOf(parsePart(parts[path], path), spreadNs, "pivotCacheDefinition");
  const extendedCacheId = readXlsxSlicerPivotCacheId(root);
  if (!hasKnownChildren(root, ["cacheSource", "cacheFields", "extLst"]) || !hasKnownAttributes(root,
    ["createdVersion", "refreshedVersion", "minRefreshableVersion", "recordCount", "refreshedBy", "refreshedDate",
      "refreshOnLoad", "saveData"], true) || ["1", "true"].includes(root.getAttribute("refreshOnLoad") ?? "")) {
    throw new Error("数据透视表使用了未映射的缓存设置。");
  }
  const sourceNode = child(root, "cacheSource");
  const reference = sourceNode && child(sourceNode, "worksheetSource");
  if (!sourceNode || sourceNode.getAttribute("type") !== "worksheet" || !hasKnownChildren(sourceNode, ["worksheetSource"])
    || !hasKnownAttributes(sourceNode, ["type"]) || !reference || !hasKnownAttributes(reference, ["ref", "sheet"])
    || !hasKnownChildren(reference, [])) throw new Error("数据透视表需要工作簿内的普通单元格区域。");
  const sheetId = sheets.get((reference.getAttribute("sheet") ?? "").toUpperCase());
  if (!sheetId) throw new Error("数据透视表来源工作表不存在。");
  const source = parseWorkbookRange(sheetId, reference.getAttribute("ref") ?? "");
  const width = checkWorkbookPivotSource(source);
  const fields = pivotMembers(child(root, "cacheFields"), "cacheField");
  if (fields.length < width || fields.length > width + maximumWorkbookPivotAxisFields * 2 + maximumWorkbookPivotCalculatedFields) {
    throw new Error("数据透视表缓存字段与源区域不一致。");
  }
  const names = fields.map(field => decodeXlsxText(field.getAttribute("name") ?? ""));
  if (new Set(names.map(name => name.toUpperCase())).size !== names.length) throw new Error("数据透视表缓存字段名称重复。");
  const calculatedFields = readXlsxPivotCalculatedFields(fields, names, width);
  if (fields.length - calculatedFields.size > width + maximumWorkbookPivotAxisFields * 2) {
    throw new Error("数据透视表的分组字段数量超出上限。");
  }
  const originals = fields.map((field, index) => {
    if (calculatedFields.has(index)) return { clockFormat: false, items: [], types: [] };
    const source = index < width;
    const database = field.getAttribute("databaseField");
    const format = Number(field.getAttribute("numFmtId") ?? 0);
    const clockFormat = source && isWorkbookClockFormat(builtinNumberFormats.get(format), 0);
    if (!hasKnownChildren(field, source ? ["sharedItems", "fieldGroup"] : ["fieldGroup"])
      || !hasKnownAttributes(field, ["name", "numFmtId", "databaseField"])
      || format !== 0 && !clockFormat
      || (source ? field.hasAttribute("databaseField") && !["1", "true"].includes(database ?? "")
        : !["0", "false"].includes(database ?? "") || !child(field, "fieldGroup"))) {
      throw new Error("数据透视表包含未映射的缓存字段。");
    }
    const list = child(field, "sharedItems");
    const items = list ? children(list) : [];
    if (items.length > maximumWorkbookPivotCells
      || list?.hasAttribute("count") && readIndex(list, "count") !== items.length) throw new Error("数据透视表共享项超出范围。");
    return { clockFormat, items: items.map(item => readPivotValue(item, dateSystem, true)), types: items.map(item => item.localName) };
  });
  const relPath = relationshipsPath(path);
  const links = readRelationships(parsePart(parts[relPath], relPath), path);
  const relation = links.get(root.getAttributeNS(relationshipNs, "id") ?? "");
  if (!relation?.path || relation.type !== pivotRoles.records || links.size !== 1) {
    throw new Error("无法定位数据透视表缓存记录。");
  }
  const recordPart = relation.path;
  const recordRoot = rootOf(parsePart(parts[recordPart], recordPart), spreadNs, "pivotCacheRecords");
  const nodes = pivotMembers(recordRoot, "r");
  if (nodes.length * width > maximumWorkbookPivotCells || root.hasAttribute("recordCount") && readIndex(root, "recordCount") !== nodes.length) {
    throw new Error("数据透视表缓存记录数量不符。");
  }
  const dateColumns = new Set<number>(), otherColumns = new Set<number>();
  // Cached records retain only the database fields. Group item ordinals are used
  // by the pivot definition, independently of raw shared indices in these rows.
  const records = nodes.map(node => {
    const values = children(node);
    if (values.length !== width) throw new Error("数据透视表缓存行缺少字段。");
    return values.map((value, column) => {
      const original = originals[column]!;
      if (value.localName !== "x") {
        (value.localName === "d" ? dateColumns : otherColumns).add(column);
        return readPivotValue(value, dateSystem);
      }
      const index = readIndex(value, "v");
      if (value.namespaceURI !== spreadNs || index === undefined || index >= original.items.length
        || !hasKnownChildren(value, []) || !hasKnownAttributes(value, ["v"])) throw new Error("数据透视表引用了未知共享项。");
      (original.types[index] === "d" ? dateColumns : otherColumns).add(column);
      return original.items[index]!;
    });
  });
  if ([...dateColumns].some(column => otherColumns.has(column))) throw new Error("数据透视表缓存混用了日期和非日期记录。");
  // A 1900 zero-day cache is unambiguously a clock. A calendar day of serial zero
  // is valid in 1904, so use the stored format or the source column's effective formats.
  const matchesSourceRows = records.length === source.endRow - source.startRow;
  const timeColumns = originals.slice(0, width).flatMap(({ clockFormat }, column) => {
    if (!records.length || records.some(record => !isWorkbookClockSerial(record[column]))) {
      if (clockFormat) throw new Error("数据透视表的时间缓存与源记录不一致。");
      return [];
    }
    if (clockFormat || dateSystem === "1900" && dateColumns.has(column)
      || matchesSourceRows && records.every((record, row) => isWorkbookClockFormat(sourceWorkbookCellAppearance(appearance,
        { sheetId, row: source.startRow + 1 + row, column: source.startColumn + column })?.numberFormat, record[column] as number))) {
      dateColumns.delete(column);
      return [column];
    }
    return [];
  });
  const cache = copyWorkbookPivotCache({ fields: names.slice(0, width), records,
    ...(dateColumns.size && { dateFields: [...dateColumns], dateSystem }),
    ...(timeColumns.length && { timeFields: timeColumns }) }, width);
  const memberFields = readXlsxPivotMemberFields(fields, names, originals.map(({ items }) => items), cache);
  const memberSources = new Set([...memberFields.values()].map(({ sourceField }) => sourceField));
  const numberFields = new Map(fields.flatMap((field, index) => {
    const numeric = readXlsxPivotNumberField(field, index, cache);
    return numeric ? [[index, numeric] as const] : [];
  }));
  const dateFields = new Map(fields.flatMap((field, index) => {
    if (numberFields.has(index) || memberFields.has(index) || memberSources.has(index)) return [];
    const date = readXlsxPivotDateField(field, index, cache, names[index]!, dateSystem);
    return date ? [[index, date] as const] : [];
  }));
  const shared = originals.map(({ items }, field) => dateFields.get(field)?.items ?? memberFields.get(field)?.items ?? items);
  return { data: { source, shared, cache, dateFields, numberFields, memberFields, calculatedFields } satisfies XlsxPivotCache, recordPart, extendedCacheId };
}
