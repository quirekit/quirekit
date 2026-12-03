import { formatWorkbookRange, workbookPivotKey, type WorkbookPivotPlan, type WorkbookPivotTable, type WorkbookPivotValue, type WorkbookSession } from "@quirekit/workbook";
import { editPartRelationships } from "../../opc/relationships";
import { relationshipNs, writePart } from "../../opc/xml";
import { writeXlsxDateSerial } from "../../value/date";
import { encodeXlsxText } from "../../worksheet/text";
import { pivotAttributes, pivotChild, pivotRoles, pivotXml } from "../xml";
import { writeXlsxPivotCalculatedField } from "./calculated";
import { writeXlsxPivotDateField } from "./dates";
import { writeXlsxPivotMemberField } from "./members";
import { writeXlsxPivotNumberField } from "./numbers";
import { pivotClockNumberFormatId, writeXlsxPivotTime } from "./time";
import { writePivotValue } from "./values";

/** @param parts - Mutable package. @param path - Cache definition part. @param recordsPath - Cache records part.
 * @param table - Pivot whose last refresh captured these records. @param sheetName - Current source sheet name.
 * @param plan - Groups shared with the table definition. @param system - Workbook epoch for native date and clock entries.
 * @returns Native cache item indexes, including grouped axis members. */
export function writeXlsxPivotCache(parts: Record<string, Uint8Array>, path: string, recordsPath: string,
  table: WorkbookPivotTable, sheetName: string, plan: WorkbookPivotPlan, system: WorkbookSession["dateSystem"]): readonly ReadonlyMap<string, number>[] {
  const { cache, source } = table;
  const definition = pivotXml("pivotCacheDefinition", path);
  const root = definition.documentElement!;
  const links = editPartRelationships(parts, path);
  root.setAttributeNS(relationshipNs, "r:id", links.add(pivotRoles.records, "/" + recordsPath));
  pivotAttributes(root, { createdVersion: 3, refreshedVersion: 3, minRefreshableVersion: 3,
    recordCount: cache.records.length });
  pivotChild(pivotChild(root, "cacheSource", { type: "worksheet" }), "worksheetSource", { ref: formatWorkbookRange(source), sheet: sheetName });
  const generatedFields = plan.dateFields.filter(field => field.field >= cache.fields.length);
  const calculated = plan.layout.calculatedFields ?? [];
  const fields = pivotChild(root, "cacheFields", { count: cache.fields.length + calculated.length + generatedFields.length + plan.memberFields.length });
  const representatives: WorkbookPivotValue[][] = [];
  const groupFields = new Map(plan.dateFields.map(field => [field.field, field]));
  const numericFields = new Map(plan.numberFields.map(field => [field.field, field]));
  const memberFields = new Map(plan.memberFields.filter(field => field.memberLevel === 1).map(field => [field.sourceField, field]));
  const pivotItems: ReadonlyMap<string, number>[] = [];
  const dateFields = new Set(cache.dateFields);
  const calendarSystem = cache.dateSystem ?? system;
  const rawIndexes = cache.fields.map((name, column) => {
    const shared = new Map<string, number>();
    const values: WorkbookPivotValue[] = [];
    representatives.push(values);
    const member = memberFields.get(column);
    for (let index = 0; index < (member?.sourceItems.length ?? cache.records.length); index++) {
      const item = member ? member.sourceItems[index]! : cache.records[index]![column]!;
      const key = workbookPivotKey(item);
      if (shared.has(key)) continue;
      shared.set(key, values.length);
      values.push(item);
    }
    const numeric = numericFields.get(column);
    const grouped = groupFields.get(column);
    const clock = cache.timeFields?.includes(column) === true;
    const typedClock = clock && !numeric && !member;
    const dateSystem = typedClock ? system : dateFields.has(column) ? calendarSystem : undefined;
    const field = pivotChild(fields, "cacheField", { name: encodeXlsxText(name), numFmtId: clock ? pivotClockNumberFormatId : 0 });
    writeSharedItems(field, values, dateSystem, typedClock);
    if (member) pivotChild(field, "fieldGroup", { par: member.field });
    pivotItems.push(numeric ? writeXlsxPivotNumberField(field, numeric)
      : grouped ? writeXlsxPivotDateField(field, grouped, grouped.clock ? system : calendarSystem) : shared);
    return shared;
  });
  for (const field of calculated) {
    writeXlsxPivotCalculatedField(fields, field);
    pivotItems.push(new Map());
  }
  for (const group of generatedFields) {
    const field = pivotChild(fields, "cacheField", { name: encodeXlsxText(group.name), numFmtId: 0, databaseField: false });
    pivotItems.push(writeXlsxPivotDateField(field, group, group.clock ? system : calendarSystem));
  }
  for (const group of plan.memberFields) {
    const field = pivotChild(fields, "cacheField", { name: encodeXlsxText(group.name), numFmtId: 0, databaseField: false });
    pivotItems.push(writeXlsxPivotMemberField(field, group, dateFields.has(group.sourceField) ? cache.dateSystem : undefined));
  }
  const records = pivotXml("pivotCacheRecords", recordsPath);
  const recordsRoot = records.documentElement!;
  recordsRoot.setAttribute("count", String(cache.records.length));
  for (const row of cache.records) {
    const entry = pivotChild(recordsRoot, "r");
    row.forEach((value, field) => {
      const index = rawIndexes[field]!.get(workbookPivotKey(value))!;
      if (representatives[field]![index] === value) pivotChild(entry, "x", { v: index });
      else writePivotValue(entry, value);
    });
  }
  links.write();
  parts[path] = writePart(definition);
  parts[recordsPath] = writePart(records);
  return pivotItems;
}

/** @param field - Database field in the cache. @param values - Raw distinct source values.
 * @param dateSystem - Workbook epoch for a typed date column. @param clock - Whether to use the native clock representation. */
function writeSharedItems(field: ReturnType<typeof pivotChild>, values: readonly WorkbookPivotValue[],
  dateSystem: WorkbookPivotTable["cache"]["dateSystem"], clock: boolean): void {
  const types = new Set(values.filter(value => value !== null).map(value => typeof value));
  const hasText = types.has("string"), hasBlank = values.includes(null);
  let minDate: string | undefined, maxDate: string | undefined;
  if (dateSystem) {
    let min = Infinity, max = -Infinity;
    for (const value of values) {
      min = Math.min(min, value as number);
      max = Math.max(max, value as number);
    }
    const serialize = clock ? writeXlsxPivotTime : writeXlsxDateSerial;
    minDate = serialize(min, dateSystem);
    maxDate = serialize(max, dateSystem);
  }
  const xml = pivotChild(field, "sharedItems", {
    count: values.length, containsString: hasText, containsBlank: hasBlank,
    containsDate: dateSystem ? true : undefined, containsNonDate: dateSystem ? false : undefined, minDate, maxDate,
    containsNumber: !dateSystem && types.has("number"),
    containsInteger: !dateSystem && types.has("number") && values.every(value => typeof value !== "number" || Number.isInteger(value)),
    containsMixedTypes: types.size > 1, containsSemiMixedTypes: hasText || hasBlank || types.has("boolean"),
    longText: values.some(value => typeof value === "string" && value.length > 255)
  });
  values.forEach(value => writePivotValue(xml, value, dateSystem, clock));
}
