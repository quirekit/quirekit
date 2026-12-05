import type { WorkbookPivotMemberLevel } from "../../../data/pivot/members/types";
import { workbookPivotKey } from "../../../data/pivot/cache";
import { refreshWorkbookPivotCalculatedFields } from "../../../data/pivot/calculated/model";
import { refreshWorkbookPivotFieldSettings } from "../../../data/pivot/field-settings/edit";
import { remapWorkbookPivotFieldMeasures } from "../../../data/pivot/field-settings/measure/settings";
import { retainWorkbookPivotFieldSettings } from "../../../data/pivot/field-settings/model";
import { retainWorkbookPivotCollapsedItems } from "../../../data/pivot/hierarchy/fields";
import { retainWorkbookPivotRowSeparators } from "../../../data/pivot/report/presentation";
import type { WorkbookPivotCache, WorkbookPivotOptions, WorkbookPivotTable } from "../../../data/pivot/types";

/** @param options - Requested source and layout. @param report - Previous report, if any.
 * @param sameSource - Whether source-specific display defaults can survive.
 * @param cache - Source values the transaction will use. @param refreshing - Whether to revalidate saved source-derived choices.
 * @returns Settings detached from the current source and output coordinates. */
export function resolveWorkbookPivotSettings(options: WorkbookPivotOptions, report: WorkbookPivotTable | undefined,
  sameSource: boolean, cache: WorkbookPivotCache, refreshing: boolean) {
  const previous = sameSource ? report : undefined;
  const calculatedFields = refreshing && previous
    ? refreshWorkbookPivotCalculatedFields(previous.calculatedFields, previous.cache.fields, cache.fields)
    : options.calculatedFields ?? previous?.calculatedFields;
  const filters = refreshing ? options.filters.map(filter => {
    if (filter.equals === undefined || cache.records.some(record =>
      workbookPivotKey(record[filter.field]!) === workbookPivotKey(filter.equals!))) return filter;
    return { field: filter.field };
  }) : options.filters;
  const grouping = new Set([...options.rowFields, ...options.columnFields]);
  const explicitGroups = new Set([...(options.dateGroups ?? []), ...(options.numberGroups ?? []), ...(options.memberGroups ?? [])]
    .map(({ field }) => field));
  const subtotals = options.subtotals ?? previous?.subtotals?.filter(({ field }) => grouping.has(field));
  const fieldItemOrder = previous?.fieldItemOrder?.filter(({ field }) => grouping.has(field));
  const previousGroups = previous?.dateGroups;
  const dateGroups = options.dateGroups?.map(group => {
    const labels = previousGroups?.find(({ field, daysPerGroup = 1 }) => field === group.field && daysPerGroup === (group.daysPerGroup ?? 1))?.labels;
    const fields = labels?.fields.filter(({ unit }) => group.units.includes(unit));
    return labels && fields?.length ? { ...group, labels: { ...labels, fields } } : group;
  }) ?? previousGroups?.filter(({ field }) => grouping.has(field) && !explicitGroups.has(field));
  const previousNumberGroups = previous?.numberGroups;
  const numberGroups = options.numberGroups?.map(group => {
    const saved = previousNumberGroups?.find(({ field, interval }) => field === group.field && interval === group.interval);
    return saved?.labels ? { ...group, labels: saved.labels } : group;
  }) ?? previousNumberGroups?.filter(({ field }) => grouping.has(field) && !explicitGroups.has(field));
  const previousMemberGroups = previous?.memberGroups;
  const memberGroups = options.memberGroups?.map(group => {
    const saved = previousMemberGroups?.find(({ field }) => field === group.field);
    const order = group.order ?? retainedMemberOrder(group, saved);
    const parents = group.parents?.map((level, index) => {
      const prior = retainedMemberOrder(level, saved?.parents?.[index]);
      return level.order || !prior ? level : { ...level, order: prior };
    });
    return { ...group, ...(order && { order }), ...(parents && { parents }) };
  }) ?? previousMemberGroups?.filter(({ field }) => grouping.has(field) && !explicitGroups.has(field));
  const retainedAxis = previous?.valuesAxis;
  const valuesAxis = options.valuesAxis ?? (retainedAxis && { ...retainedAxis,
    position: Math.min(retainedAxis.position, (retainedAxis.axis === "row" ? options.rowFields : options.columnFields).length) });
  const settings = { ...options, filters, subtotals, fieldItemOrder, dateGroups, numberGroups, memberGroups, valuesAxis, calculatedFields,
    valuesHeaderRow: options.valuesHeaderRow ?? previous?.valuesHeaderRow,
    reportLayout: options.reportLayout ?? report?.reportLayout,
    showDetails: options.showDetails ?? report?.showDetails,
    showExpandCollapse: options.showExpandCollapse ?? report?.showExpandCollapse };
  const collapsedItems = retainWorkbookPivotCollapsedItems(settings, options.collapsedItems ?? previous?.collapsedItems);
  const earlier = report?.reportPresentation;
  const requested = options.reportPresentation;
  const oldRows = typeof earlier?.blankRows === "boolean" ? earlier.blankRows : previous?.reportPresentation?.blankRows;
  const blankRows = requested?.blankRows ?? retainWorkbookPivotRowSeparators(settings, oldRows);
  const retainedFields = retainWorkbookPivotFieldSettings(settings, cache.fields.length, options.fieldSettings ?? previous?.fieldSettings, previous);
  const fieldSettings = previous && options.fieldSettings === undefined
    ? remapWorkbookPivotFieldMeasures(retainedFields, previous, settings) : retainedFields;
  const appliedFieldSettings = refreshing ? refreshWorkbookPivotFieldSettings(cache, { ...settings, fieldSettings }) : fieldSettings;
  return { ...settings, collapsedItems, fieldSettings: appliedFieldSettings, reportPresentation: { ...earlier, ...requested, blankRows } };
}

/** @param level - Requested grouping level. @param prior - Earlier level at the same source and depth.
 * @returns Saved order when the displayed named groups still have the same members. */
function retainedMemberOrder(level: WorkbookPivotMemberLevel, prior?: WorkbookPivotMemberLevel) {
  return prior?.order && JSON.stringify(prior.groups) === JSON.stringify(level.groups) ? prior.order : undefined;
}
