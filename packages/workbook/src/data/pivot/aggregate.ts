import { WorkbookError } from "../../model/error";
import { createWorkbookPivotAxis } from "./axis";
import { createWorkbookPivotMeasureScorer, workbookPivotMeasureSortScores } from "./field-settings/measure/scores";
import { filterWorkbookPivotRecords } from "./field-settings/records";
import { maximumWorkbookPivotCells } from "./cache";
import { addWorkbookPivotSourceSums, prepareWorkbookPivotCalculator } from "./calculated/runtime";
import { pivotDivisionError } from "./calculated/operations";
import type { WorkbookPivotNumericResult } from "./calculated/types";
import { workbookPivotDisplayDepths, workbookPivotResultReader } from "./display/resolve";
import { addWorkbookPivotStatistic, createWorkbookPivotStatistic, summarizeWorkbookPivotStatistic } from "./statistics";
import type { WorkbookPivotCache, WorkbookPivotGroup, WorkbookPivotLayout } from "./types";

/** @param cache - Cached source values. @param layout - Validated field placements.
 * @param member - Resolves a raw or grouped item for the axis.
 * @param blankRowFields - Native row fields whose groups end with a blank slot.
 * @returns Sparse accumulators and the visible tuples in display order. */
export function aggregateWorkbookPivot(cache: WorkbookPivotCache, layout: WorkbookPivotLayout, member: Parameters<typeof createWorkbookPivotAxis>[3],
  blankRowFields: readonly number[]) {
  const { rowFields, columnFields, values } = layout;
  const depths = workbookPivotDisplayDepths(layout);
  const headingsFirst = layout.reportLayout !== undefined && layout.reportLayout.form !== "tabular";
  const rows = createWorkbookPivotAxis(rowFields, layout, layout.totalRow !== false, member, depths.rows, headingsFirst, new Set(blankRowFields));
  const columns = createWorkbookPivotAxis(columnFields, layout, layout.totalColumn !== false, member, depths.columns);
  const scorer = createWorkbookPivotMeasureScorer(cache, layout, member);
  const { records, rowMembers, columnMembers } = filterWorkbookPivotRecords(cache, layout, member, scorer);
  const sortScores = workbookPivotMeasureSortScores(records, layout, scorer);
  const width = cache.fields.length;
  const calculator = layout.calculatedFields?.length
    ? prepareWorkbookPivotCalculator(cache.fields, layout.calculatedFields, values.map(({ field }) => field)) : undefined;
  const inputs = calculator?.inputs ?? [];
  type Bucket = {
    /** Ordinary measures keep their selected summary function. */
    statistics: (ReturnType<typeof createWorkbookPivotStatistic> | undefined)[];
    /** Deduplicated source sums for the calculated measures and their dependencies. */
    sums: Float64Array | undefined;
    /** Formulas are evaluated once after all matching rows have been accumulated. */
    computed?: ReturnType<NonNullable<typeof calculator>["calculate"]>;
  };
  const buckets = new Map<WorkbookPivotGroup, Map<WorkbookPivotGroup, Bucket>>();
  let statisticsCount = 0;
  for (const record of rowMembers) rows.include(record);
  for (const record of columnMembers) columns.include(record);

  // Aggregate each source record into its visible intersections and hidden denominator
  // prefixes. Bound the reported rectangle separately from the added statistics.
  for (const record of records) {
    const rowGroups = rows.include(record);
    const columnGroups = columns.include(record);
    if (rows.count * columns.count * values.length > maximumWorkbookPivotCells) {
      throw new WorkbookError("resource-limit", "透视表输出范围过大，请减少字段或筛选数据。");
    }
    for (const row of rowGroups) {
      let byColumn = buckets.get(row);
      if (!byColumn) { byColumn = new Map(); buckets.set(row, byColumn); }
      for (const column of columnGroups) {
        let bucket = byColumn.get(column);
        if (!bucket) {
          statisticsCount += values.length + inputs.length;
          if (statisticsCount > maximumWorkbookPivotCells * 2) {
            throw new WorkbookError("resource-limit", "透视表的显示计算涉及过多汇总格，请减少字段或筛选数据。");
          }
          bucket = { statistics: values.map(({ field }) => field < width ? createWorkbookPivotStatistic() : undefined),
            sums: inputs.length ? new Float64Array(inputs.length) : undefined };
          byColumn.set(column, bucket);
        }
        values.forEach(({ field }, index) => {
          const statistic = bucket.statistics[index];
          if (statistic) addWorkbookPivotStatistic(record[field]!, statistic);
        });
        if (bucket.sums) addWorkbookPivotSourceSums(record, inputs, bucket.sums);
      }
    }
  }
  let empty: Bucket["computed"];
  const emptyStatistic = layout.reportPresentation?.empty?.enabled === false ? createWorkbookPivotStatistic() : undefined;
  let formulaCost = 0;
  /** @param row - Row group. @param column - Column group. @param measure - Value index.
   * @param rawAxis - Use the measure's aggregation on this denominator axis.
   * @returns The numeric summary before applying a relative display calculation. */
  function read(row: WorkbookPivotGroup, column: WorkbookPivotGroup, measure: number, rawAxis?: "row" | "column"): WorkbookPivotNumericResult {
    const { field, aggregate } = values[measure]!;
    const bucket = buckets.get(row)?.get(column);
    if (field >= width) {
      if (!bucket) return (empty ??= calculator!.calculate())[field - width]!;
      if (!bucket.computed) {
        formulaCost += calculator!.cost;
        if (formulaCost > maximumWorkbookPivotCells * 100) {
          throw new WorkbookError("resource-limit", "透视表的计算字段涉及过多运算，请减少交叉项或简化公式。");
        }
        bucket.computed = calculator!.calculate(bucket.sums);
      }
      return bucket.computed[field - width]!;
    }
    const rowFunction = row.subtotal === "automatic" || rawAxis === "row" ? undefined : row.subtotal;
    const columnFunction = column.subtotal === "automatic" || rawAxis === "column" ? undefined : column.subtotal;
    const statistic = bucket?.statistics[measure] ?? emptyStatistic;
    return summarizeWorkbookPivotStatistic(statistic, rowFunction ?? columnFunction ?? aggregate)
      ?? (emptyStatistic ? pivotDivisionError : null);
  }

  return { rows: rows.groups(sortScores), columns: columns.groups(sortScores), records, read: workbookPivotResultReader(layout, rows, columns, read, width),
    /** @param row - Row grouping. @param column - Column grouping. @returns Whether records matched the summary. */
    hasRecords: (row: WorkbookPivotGroup, column: WorkbookPivotGroup) => buckets.get(row)?.has(column) ?? false };
}
