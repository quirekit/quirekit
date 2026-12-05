import { workbookPivotCaptions, workbookPivotFieldNames, workbookPivotNumberSources, workbookPivotValuesAxis, type WorkbookPivotChange,
  type WorkbookPivotDisplayMode, type WorkbookPivotResultCaption, type WorkbookPivotSummary, type WorkbookPivotTable } from "@quirekit/workbook";
import { boundedText, presentWorkbookRange } from "../view";
import { describeWorkbookPivotFieldSettings, describeWorkbookPivotLevel, describeWorkbookPivotMemberGroups,
  presentWorkbookPivotFieldSettings, presentWorkbookPivotMemberGroups } from "./pivot-fields";
import { describeWorkbookPivotSlicers, presentWorkbookPivotSlicers } from "./pivot/slicers";

/** @param table - Native definition or directory summary. @returns Layout and typed filter summaries without cache records. */
export function presentWorkbookPivot(table: WorkbookPivotTable | WorkbookPivotSummary) {
  const { id, name, source, output, rowFields, columnFields, values, filters, subtotals, dateGroups, numberGroups, memberGroups,
    calculatedFields, reportPresentation } = table;
  const { fields, records, dateFields, timeFields, numberFields } = "cache" in table
    ? { fields: workbookPivotFieldNames(table.cache.fields, calculatedFields), records: table.cache.records.length,
      dateFields: table.cache.dateFields, timeFields: table.cache.timeFields,
      numberFields: [...workbookPivotNumberSources(table.cache).keys()] } : table;
  const captions = workbookPivotCaptions({ fields }, values);
  const used = new Set([...rowFields, ...columnFields, ...values.map(value => value.field), ...filters.map(filter => filter.field),
    ...(table.slicers?.map(group => group.field) ?? [])]);
  return { id, name, source: presentWorkbookRange(source), output: presentWorkbookRange(output), rowFields, columnFields,
    valuesAxis: workbookPivotValuesAxis(table), showDetails: table.showDetails !== false, showExpandCollapse: table.showExpandCollapse !== false,
    ...(table.collapsedItems?.length && { collapsedItems: table.collapsedItems.slice(0, 16).map(({ field, level, memberLevel, items }) => ({
      field, ...(level && { level }), ...(memberLevel && { memberLevel }), count: items.length, items: items.slice(0, 8).map(item => boundedText(item, 80)),
      ...(items.length > 8 && { truncated: true })
    })) }),
    ...(table.fieldSettings?.length && { fieldSettings: presentWorkbookPivotFieldSettings(table.fieldSettings) }),
    ...(table.slicers?.length && { slicers: presentWorkbookPivotSlicers(table), slicerCount: table.slicers.length }),
    ...(table.valuesHeaderRow && { valuesHeaderRow: true }),
    ...(table.reportLayout && { reportLayout: table.reportLayout }),
    ...(reportPresentation && { reportPresentation: { blankRows: reportPresentation.blankRows,
      empty: presentResultCaption(reportPresentation.empty), error: presentResultCaption(reportPresentation.error) } }),
    values: values.map(({ field, aggregate, display }, index) => ({
      index, field, aggregate, caption: boundedText(captions[index]!, 60), ...(display && { display })
    })),
    filters: filters.map(({ field, equals }) => ({ field, ...(equals !== undefined && { equals: boundedText(equals, 60) }),
      ...(typeof equals === "string" && equals.length > 60 && { truncated: true }) })),
    fieldCount: fields.length, fields: [...used].map(index => ({ index, name: boundedText(fields[index]!, 60) })),
    ...(calculatedFields?.length && { sourceFieldCount: fields.length - calculatedFields.length,
      calculatedFields: calculatedFields.map(({ name, formula }, index) => ({
        field: fields.length - calculatedFields.length + index, name: boundedText(name, 255),
        formula: boundedText(formula, 512), ...(formula.length > 512 && { truncated: true })
      })) }),
    ...(dateFields?.length && { dateFields }),
    ...(timeFields?.length && { timeFields }),
    ...(dateGroups?.length && { dateGroups: dateGroups.map(({ field, units, start, end, daysPerGroup }) =>
      ({ field, units, ...(start && { start }), ...(end && { end }), ...(daysPerGroup && { daysPerGroup }) })) }),
    ...(numberFields?.length && { numberFields }),
    ...(numberGroups?.length && { numberGroups: numberGroups.map(({ field, interval, start, end }) =>
      ({ field, interval, ...(start !== undefined && { start }), ...(end !== undefined && { end }) })) }),
    ...(memberGroups?.length && { memberGroups: presentWorkbookPivotMemberGroups(memberGroups, fields) }),
    subtotals: subtotals ?? [], recordCount: records, totalRow: table.totalRow !== false, totalColumn: table.totalColumn !== false };
}

/** @param caption - Saved result display settings. @returns A bounded literal for the directory. */
function presentResultCaption(caption: WorkbookPivotResultCaption | undefined) {
  if (caption) return { enabled: caption.enabled, text: boundedText(caption.text, 100), ...(caption.text.length > 100 && { truncated: true }) };
}

/** @param changes - Exact journal changes. @returns Bounded previews of both pivot configurations. */
export function presentWorkbookPivotChanges(changes: readonly WorkbookPivotChange[] | undefined) {
  const count = changes?.length ?? 0;
  const entries = (changes ?? []).slice(0, 8).map(({ id, before, after }) => ({
    id, before: before && presentWorkbookPivot(before), after: after && presentWorkbookPivot(after)
  }));
  return { count, entries };
}

/** @param change - One proposed definition change. @param names - Readable worksheet names. @returns A review line. */
export function describeWorkbookPivotChange({ before, after }: WorkbookPivotChange, names: ReadonlyMap<string, string>): string {
  const table = (after ?? before)!;
  const source = presentWorkbookRange(table.source);
  const output = presentWorkbookRange(table.output);
  const verb = after ? before ? "Update" : "Create" : "Remove";
  const outer = new Set([...table.rowFields.slice(0, -1), ...table.columnFields.slice(0, -1),
    ...(table.dateGroups ?? []).filter(({ units }) => units.length > 1).map(({ field }) => field),
    ...(table.memberGroups ?? []).filter(({ showMembers, parents }) => showMembers !== false || parents?.length).map(({ field }) => field)]);
  const subtotals = after?.subtotals?.filter(({ field }) => outer.has(field)).map(({ field, aggregate }) =>
    `${boundedText(table.cache.fields[field]!, 60)} (${aggregate})`);
  const change = subtotals?.length ? ` Subtotals for ${subtotals.join(", ")}.`
    : after && before?.subtotals?.some(({ field }) => before.rowFields.slice(0, -1).includes(field) || before.columnFields.slice(0, -1).includes(field))
      ? " Subtotals removed." : "";
  const dates = after?.dateGroups?.map(({ field, units, start, end, daysPerGroup }) =>
    `${boundedText(table.cache.fields[field]!, 60)} (${daysPerGroup ? `every ${daysPerGroup} days` : units.join(", ")}${start || end ? ` from ${start ?? "auto"} through ${end ?? "auto"}` : ""})`);
  const dateLayout = after?.dateGroups?.length ? after : before;
  const timeCount = dateLayout?.dateGroups?.filter(({ field }) => dateLayout.cache.timeFields?.includes(field)).length ?? 0;
  const period = timeCount === 0 ? "Date" : timeCount === dateLayout?.dateGroups?.length ? "Time" : "Date and time";
  const grouping = dates?.length ? ` ${period} grouping for ${dates.join(", ")}.`
    : after && before?.dateGroups?.length ? ` ${period} grouping removed.` : "";
  const numbers = after?.numberGroups?.map(({ field, interval, start, end }) =>
    `${boundedText(table.cache.fields[field]!, 60)} (every ${interval} from ${start ?? "auto"} through ${end ?? "auto"})`);
  const numericGrouping = numbers?.length ? ` Number grouping for ${numbers.join(", ")}.`
    : after && before?.numberGroups?.length ? " Number grouping removed." : "";
  const placement = describeValuesAxis(before, after);
  const form = after?.reportLayout;
  const reportLayout = form && (form.form !== before?.reportLayout?.form || form.repeatLabels !== before.reportLayout.repeatLabels)
    ? ` Use ${form.form} layout ${form.repeatLabels ? "with repeated labels" : "with one label per group"}.` : "";
  const details = before && after && (before.showDetails === false) !== (after.showDetails === false)
    ? (after.showDetails === false ? " Disable showing value details." : " Enable showing value details.") : "";
  return `${verb} PivotTable "${table.name}" in "${names.get(output.sheetId) ?? output.sheetId}" ${output.range}`
    + (after ? ` using "${names.get(source.sheetId) ?? source.sheetId}" ${source.range} (${after.cache.records.length} records).` : ".")
    + change + grouping + numericGrouping + describeWorkbookPivotMemberGroups(before, after) + placement + reportLayout + describeValueDisplays(before, after)
    + describeCalculatedFields(before, after) + describeExpansion(before, after) + describeResultPresentation(before, after)
    + describeWorkbookPivotFieldSettings(before, after) + describeWorkbookPivotSlicers(before, after, names) + details;
}

/** @param label - Class of result. @param before - Prior caption. @param after - Proposed caption.
 * @returns A bounded review sentence when the replacement settings change. */
function describeResultCaption(label: "empty results" | "error values", before: WorkbookPivotResultCaption | undefined,
  after: WorkbookPivotResultCaption | undefined): string {
  if (before?.enabled === after?.enabled && before?.text === after?.text) return "";
  if (!after && label === "empty results" || after?.enabled && !after.text) return ` Display ${label} as blanks.`;
  if (after?.enabled) return ` Display ${label} as "${boundedText(after.text, 100)}".`;
  return ` Show underlying ${label}.`;
}

/** @param before - Prior report. @param after - Proposed report. @returns Changes to blank rows and result captions. */
function describeResultPresentation(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after) return "";
  const prior = before?.reportPresentation;
  const next = after.reportPresentation;
  const rows = next?.blankRows;
  let separators = "";
  if (JSON.stringify(prior?.blankRows) !== JSON.stringify(rows)) {
    if (rows === true) separators = " Insert blank rows after parent row groups.";
    else if (!rows) separators = " Remove group separators.";
    else separators = ` Insert blank rows after groups in ${rows.map(({ field, level, memberLevel }) =>
      boundedText(after.cache.fields[field]!, 60) + describeWorkbookPivotLevel(level, memberLevel)).join(", ")}.`;
  }
  return separators + describeResultCaption("empty results", prior?.empty, next?.empty)
    + describeResultCaption("error values", prior?.error, next?.error);
}

/** @param before - Prior report. @param after - Proposed report.
 * @returns Changes to the collapsed field items or button visibility. */
function describeExpansion(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after) return "";
  const visibility = (before?.showExpandCollapse === false) !== (after.showExpandCollapse === false)
    ? after.showExpandCollapse === false ? " Hide the expand and collapse buttons." : " Show the expand and collapse buttons." : "";
  if (JSON.stringify(before?.collapsedItems) === JSON.stringify(after.collapsedItems)) return visibility;
  const fields = (after.collapsedItems ?? []).slice(0, 8).map(({ field, level, memberLevel, items }) =>
    `${boundedText(after.cache.fields[field]!, 60)}${describeWorkbookPivotLevel(level, memberLevel)} (${items.length} ${items.length === 1 ? "item" : "items"})`);
  return (fields.length ? ` Collapsed groups in ${fields.join(", ")}.` : " Expand all previously collapsed items.") + visibility;
}

/** @param before - Previous definition. @param after - Proposed definition.
 * @returns Formula definitions added, changed or removed in this review. */
function describeCalculatedFields(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after) return "";
  const prior = new Map(before?.calculatedFields?.map(({ name, formula }) => [name, formula]));
  const names = new Set(after.calculatedFields?.map(({ name }) => name));
  const changes = after.calculatedFields?.filter(({ name, formula }) => formula !== prior.get(name)) ?? [];
  const removed = [...prior.keys()].filter(name => !names.has(name));
  const formulas = changes.slice(0, 6).map(({ name, formula }) => boundedText(name, 60) + " " + boundedText(formula, 140));
  const details = formulas.length ? " Calculated fields " + formulas.join(", ") + "." : "";
  return details + (removed.length ? " Removed calculated fields " + removed.slice(0, 6).map(name => boundedText(name, 60)).join(", ") + "." : "");
}

/** @param before - Previous definition. @param after - Proposed definition. @returns The changed Values field placement in review. */
function describeValuesAxis(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after || after.values.length < 2) return "";
  const placement = workbookPivotValuesAxis(after);
  const previous = before && workbookPivotValuesAxis(before);
  if (before && before.values.length > 1 && previous?.axis === placement.axis && previous.position === placement.position) return "";
  const fields = placement.axis === "row" ? after.rowFields : after.columnFields;
  const field = fields[placement.position - 1];
  const position = field === undefined ? "at the beginning" : `after ${boundedText(after.cache.fields[field]!, 60)}`;
  return ` Values on ${placement.axis === "row" ? "rows" : "columns"} ${position}.`;
}

const measureDisplayNames: Readonly<Record<WorkbookPivotDisplayMode, string>> = {
  percentOfRow: "percent of row total", percentOfCol: "percent of column total", percentOfTotal: "percent of grand total",
  percentOfParentRow: "percent of parent row total", percentOfParentCol: "percent of parent column total",
  percentOfParent: "percent of parent total", index: "index"
};

/** @param before - Previous definition. @param after - Proposed definition.
 * @returns A bounded description of changed value displays for review. */
function describeValueDisplays(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): string {
  if (!after) return "";
  const fields = workbookPivotFieldNames(after.cache.fields, after.calculatedFields);
  const changes = after.values.flatMap(({ field, caption, display }, index) => {
    const previous = before?.values[index]?.display;
    if (JSON.stringify(previous) === JSON.stringify(display)) return [];
    const name = boundedText(caption ?? fields[field]!, 60);
    const mode = display ? measureDisplayNames[display.mode] : "raw summary";
    const reference = display?.mode === "percentOfParent" ? ` by "${boundedText(after.cache.fields[display.baseField]!, 60)}"` : "";
    return [`"${name}" as ${mode}${reference}`];
  });
  return changes.length ? ` Show ${changes.join(", ")}.` : "";
}
