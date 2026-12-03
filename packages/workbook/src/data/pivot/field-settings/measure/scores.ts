import { WorkbookError } from "../../../../model/error";
import { maximumWorkbookPivotCells, workbookPivotKey } from "../../cache";
import { addWorkbookPivotSourceSums, prepareWorkbookPivotCalculator } from "../../calculated/runtime";
import { addWorkbookPivotStatistic, createWorkbookPivotStatistic, summarizeWorkbookPivotStatistic } from "../../statistics";
import type { WorkbookPivotCache, WorkbookPivotLayout, WorkbookPivotValue } from "../../types";
import type { WorkbookPivotMeasureScore, WorkbookPivotMeasureScores, WorkbookPivotMemberReader, WorkbookPivotRecord } from "../types";

/** @param items - Typed items up to one grouping level. @returns Identity that retains types and ignores member text case. */
export function workbookPivotPrefixKey(items: readonly WorkbookPivotValue[]): string {
  return JSON.stringify(items.map(workbookPivotKey));
}

/** @param cache - Latest source values. @param layout - Measures in their projected field space. @param member - Axis item lookup.
 * @returns A bounded aggregation for one measure and axis prefix, separate from display formulas and subtotals. */
export function createWorkbookPivotMeasureScorer(cache: WorkbookPivotCache, layout: WorkbookPivotLayout, member: WorkbookPivotMemberReader) {
  const width = cache.fields.length;
  const calculators = new Map<number, ReturnType<typeof prepareWorkbookPivotCalculator>>();
  let formulaCost = 0;

  return {
    /** @param records - Records admitted by preceding conditions. @param prefix - Fields through the candidate member.
     * @param measure - Placed aggregate. @returns Numeric summaries and a lookup for their source records. */
    summarize(records: readonly WorkbookPivotRecord[], prefix: readonly number[], measure: number) {
      const { field, aggregate } = layout.values[measure]!;
      let calculator = calculators.get(field);
      if (field >= width && !calculator) {
        calculator = prepareWorkbookPivotCalculator(cache.fields, layout.calculatedFields, [field]);
        calculators.set(field, calculator);
      }
      type Bucket = {
        /** Typed path up to the candidate. */
        members: WorkbookPivotValue[];
        /** Raw source statistics, or operand sums for one calculated field. */
        state: ReturnType<typeof createWorkbookPivotStatistic> | Float64Array;
      };
      const groups = new Map<string, Bucket>();
      const keys = new WeakMap<WorkbookPivotRecord, string>();
      for (const record of records) {
        const members = prefix.map(level => member(record, level));
        const key = workbookPivotPrefixKey(members);
        keys.set(record, key);
        let bucket = groups.get(key);
        if (!bucket) {
          bucket = { members, state: calculator ? new Float64Array(calculator.inputs.length) : createWorkbookPivotStatistic() };
          groups.set(key, bucket);
        }
        if (bucket.state instanceof Float64Array) addWorkbookPivotSourceSums(record, calculator!.inputs, bucket.state);
        else addWorkbookPivotStatistic(record[field]!, bucket.state);
      }

      const scores = new Map<string, WorkbookPivotMeasureScore>();
      for (const [key, { members, state }] of groups) {
        let value;
        if (state instanceof Float64Array) {
          formulaCost += calculator!.cost;
          if (formulaCost > maximumWorkbookPivotCells * 100) {
            throw new WorkbookError("resource-limit", "数据透视表的数值筛选或排序涉及过多计算，请简化计算字段。");
          }
          value = calculator!.calculate(state)[field - width];
        } else value = summarizeWorkbookPivotStatistic(state, aggregate);
        scores.set(key, { parent: workbookPivotPrefixKey(members.slice(0, -1)), value: typeof value === "number" ? value : null });
      }
      return {
        scores,
        /** @param record - A row also eligible for the label axis. @returns Its prefix key, including rows with no numeric match. */
        key: (record: WorkbookPivotRecord) => keys.get(record) ?? workbookPivotPrefixKey(prefix.map(level => member(record, level)))
      };
    }
  };
}

/** @param records - Records after all filters. @param layout - Native grouping dimensions. @param scorer - Raw statistics reader.
 * @returns Per-field sort scores without adding hidden cross-tab intersections. */
export function workbookPivotMeasureSortScores(records: readonly WorkbookPivotRecord[], layout: WorkbookPivotLayout,
  scorer: ReturnType<typeof createWorkbookPivotMeasureScorer>): WorkbookPivotMeasureScores | undefined {
  const scores = new Map<number, ReadonlyMap<string, WorkbookPivotMeasureScore>>();
  for (const { field, sort } of layout.fieldSettings ?? []) {
    if (typeof sort !== "object") continue;
    const axis = layout.rowFields.includes(field) ? layout.rowFields : layout.columnFields;
    const prefix = axis.slice(0, axis.indexOf(field) + 1);
    scores.set(field, scorer.summarize(records, prefix, sort.measure).scores);
  }
  return scores.size ? scores : undefined;
}
