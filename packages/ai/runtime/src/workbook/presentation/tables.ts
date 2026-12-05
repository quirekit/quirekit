import { formatWorkbookColumn, formatWorkbookRange, sameWorkbookAutoFilter, sameWorkbookStructuredTableLayout, workbookStructuredTableData, WorkbookError,
  type WorkbookAutoFilter, type WorkbookDirectory, type WorkbookStructuredTableChange } from "@quirekit/workbook";
import { boundedText, boundWorkbookPage, presentWorkbookRange } from "../view";
import { describeWorkbookSortChanges, presentWorkbookSortDelta, presentWorkbookSorts } from "./sorts";

/** @param change - Ordered table definitions. @returns A bounded list of headings changed in existing physical columns. */
function renamedWorkbookColumns({ before, after }: WorkbookStructuredTableChange) {
  const entries: { column: string; before: string; after: string }[] = [];
  let count = 0;
  if (before && after) for (const [offset, title] of after.columns.entries()) {
    const column = after.range.startColumn + offset;
    const previous = before.columns[column - before.range.startColumn];
    if (previous === undefined || previous === title) continue;
    count++;
    if (entries.length < 4) entries.push({ column: formatWorkbookColumn(column), before: previous, after: title });
  }
  return { count, entries };
}

/** @param change - Exact table transition. @returns A bounded list of added, updated and removed calculated formulas. */
function changedWorkbookCalculatedColumns({ before, after }: WorkbookStructuredTableChange) {
  const old = new Map(before?.calculatedColumns?.map(({ column, formula }) => [column, formula]));
  const next = new Map(after?.calculatedColumns?.map(({ column, formula }) => [column, formula]));
  const entries: { column: string; before: string | null; after: string | null }[] = [];
  let count = 0;
  for (const column of new Set([...old.keys(), ...next.keys()])) {
    const previous = old.get(column), current = next.get(column);
    if (previous === current) continue;
    count++;
    if (entries.length < 4) entries.push({ column: formatWorkbookColumn(column),
      before: previous ? boundedText(previous, 120) : null, after: current ? boundedText(current, 120) : null });
  }
  return { count, entries };
}

/** @param filter - Saved filter if the table shows filter buttons. @returns Bounded filter scope and last application. */
function presentWorkbookTableFilter(filter: WorkbookAutoFilter | undefined) {
  return filter ? { filterRange: formatWorkbookRange(filter.range), filteredColumns: filter.columns.length, hiddenRows: filter.hiddenRows.length }
    : { filterRange: null };
}

/** @param tables - Table definitions from the readable workbook directory. @param query - Optional sheet, exact table and page.
 * @returns Structured names and A1 sources, or the requested table's headings and known criteria. */
export function presentWorkbookStructuredTables(tables: NonNullable<WorkbookDirectory["structuredTables"]>,
  { name, sheetId, offset = 0, limit = 12 }: { name?: string; sheetId?: string; offset?: number; limit?: number }) {
  const scope = sheetId === undefined ? tables : tables.filter(table => table.range.sheetId === sheetId);
  const size = Math.min(limit, 20);
  if (name !== undefined) {
    const table = scope.find(candidate => candidate.name.toUpperCase() === name.toUpperCase());
    if (!table) throw new WorkbookError("invalid-input", "Read the structured table directory and choose an existing table name.");
    const columns = table.columns ?? [];
    const data = workbookStructuredTableData(table);
    const filter = table.filter?.value;
    const sorts = presentWorkbookSorts(table.sorts);
    const criteria = new Map(filter?.columns.map(({ column, rule }) => [column, rule]));
    const calculated = new Map(table.calculatedColumns?.map(({ column, formula }) => [column, formula]));
    const entries = columns.slice(offset, offset + size).map((heading, index) => {
      const column = table.range.startColumn + offset + index;
      const rule = criteria.get(column);
      const bounded = rule?.kind === "values" && (rule.values.length + (rule.dates?.length ?? 0) > 20 || rule.values.some(value => value.length > 256))
        ? { kind: rule.kind, valueCount: rule.values.length, dateGroupCount: rule.dates?.length ?? 0, blanks: rule.blanks, truncated: true }
        : rule;
      const formula = calculated.get(column);
      return { name: heading, column: formatWorkbookColumn(column), ...(bounded && { filter: bounded }),
        ...(formula && { calculatedFormula: boundedText(formula, 120) }) };
    });
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < columns.length ? following : null);
    return { ...(table.id && { id: table.id }), name: table.name, ...presentWorkbookRange(table.range), columnCount: columns.length,
      data: data ? presentWorkbookRange(data).range : null,
      header: table.header, totals: table.totals,
      ...presentWorkbookTableFilter(filter), ...(sorts.length && { sorts }), columns: page.entries, nextOffset: page.nextOffset };
  }
  const entries = scope.slice(offset, offset + size).map(table => {
    const data = workbookStructuredTableData(table);
    const savedSortCount = Number(Boolean(table.sorts?.table)) + Number(Boolean(table.sorts?.filter));
    return { ...(table.id && { id: table.id }), name: table.name, ...presentWorkbookRange(table.range), data: data ? presentWorkbookRange(data).range : null,
      header: table.header, totals: table.totals, columnCount: table.columns?.length ?? 0,
      ...(savedSortCount && { savedSortCount }), ...presentWorkbookTableFilter(table.filter?.value) };
  });
  const following = offset + entries.length;
  const page = boundWorkbookPage(entries, offset, following < scope.length ? following : null);
  return { structuredTableCount: scope.length, structuredTables: page.entries, nextOffset: page.nextOffset };
}

/** @param changes - Proposed or published native table updates. @returns Bounded metadata without the entire column list. */
export function presentWorkbookStructuredTableChanges(changes: readonly WorkbookStructuredTableChange[] = []) {
  const entries = changes.slice(0, 20).map(change => {
    const { id, before, after } = change;
    /** @param table - Table on one side of the edit. @returns The named range and its filter control state. */
    const describe = (table: NonNullable<WorkbookStructuredTableChange["after"]>) => ({ name: table.name,
      ...presentWorkbookRange(table.range), columnCount: table.columns.length, showFilter: table.showFilter, totals: table.totals,
      ...(table.filter && presentWorkbookTableFilter(table.filter)) });
    const renamed = renamedWorkbookColumns(change);
    const calculated = changedWorkbookCalculatedColumns(change);
    const sortChanges = presentWorkbookSortDelta(before?.sorts, after?.sorts);
    return { id, before: before && describe(before), after: after && describe(after),
      ...(renamed.count && { renamedColumnCount: renamed.count, renamedColumns: renamed.entries }),
      ...(calculated.count && { calculatedColumnChangeCount: calculated.count, calculatedColumnChanges: calculated.entries }),
      ...(sortChanges.length && { sortChanges }) };
  });
  return { count: changes.length, entries: boundWorkbookPage(entries, 0, null).entries };
}

/** @param change - Exact table transition. @param names - Visible worksheet names. @returns User-facing publication scope. */
export function describeWorkbookStructuredTableChange(change: WorkbookStructuredTableChange, names: ReadonlyMap<string, string>): string {
  const { before, after } = change;
  const table = after ?? before!;
  const scope = `${names.get(table.range.sheetId) ?? table.range.sheetId}!${formatWorkbookRange(table.range)}`;
  const sorts = presentWorkbookSortDelta(before?.sorts, after?.sorts);
  const sorting = describeWorkbookSortChanges({ entries: sorts, count: sorts.length }, names, table.name).join(" ");
  const calculated = changedWorkbookCalculatedColumns(change);
  const updates = calculated.entries.map(entry => entry.after
    ? `Set the calculated formula for ${table.name} column ${entry.column} to ${JSON.stringify(entry.after)}.`
    : `Stop filling new rows of ${table.name} column ${entry.column} with a calculated formula.`);
  if (calculated.count > calculated.entries.length) updates.push(`Change ${calculated.count} calculated columns in total.`);
  if (sorting) updates.push(sorting);
  const detail = updates.length ? ` ${updates.join(" ")}` : "";
  if (!after) return `Convert structured table ${table.name} in ${scope} to a regular range and keep its cell contents and formatting.${detail}`;
  if (!before) return `Create structured table ${table.name} in ${scope} with ${table.columns.length} columns.${detail}`;
  if (sameWorkbookStructuredTableLayout(before, after)) return updates.join(" ");
  const earlier = `${before.name} at ${formatWorkbookRange(before.range)}`;
  const totals = before.totals === after.totals ? "" : after.totals ? " Show the totals row." : " Hide the totals row.";
  const filters = before.showFilter === after.showFilter ? "" : after.showFilter ? " Show filter buttons." : " Hide filter buttons.";
  let visibility = "";
  if (!sameWorkbookAutoFilter(before.filter, after.filter)) {
    if (before.filter && after.filter && sameWorkbookAutoFilter({ ...before.filter, range: after.filter.range }, after.filter)) {
      visibility = " Keep the existing criteria and hidden rows in the updated filter range.";
    } else if (after.filter) {
      const columns = after.filter.columns.length, rows = after.filter.hiddenRows.length;
      visibility = ` Apply filters to ${columns} column${columns === 1 ? "" : "s"}, hiding ${rows} worksheet row${rows === 1 ? "" : "s"}.`;
    } else visibility = " Clear this table's filter conditions.";
  }
  const headings = renamedWorkbookColumns(change);
  const renames = headings.entries.map(column =>
    ` Rename column ${column.column} from ${JSON.stringify(column.before)} to ${JSON.stringify(column.after)}.`);
  const extra = headings.count > renames.length ? ` ${headings.count} columns renamed in total.` : "";
  return `Update structured table ${earlier} to ${after.name} in ${scope}.${renames.join("")}${extra}${totals}${filters}${visibility}${detail}`;
}
