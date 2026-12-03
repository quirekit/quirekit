import { WorkbookError } from "../../../../model/error";
import type { WorkbookPivotMeasureFilter, WorkbookPivotMeasureScore, WorkbookPivotRankFilter, WorkbookPivotValueFilter } from "../types";

/** @param filter - Validated comparison. @param value - Raw numeric summary. @returns Whether this prefix should remain. */
function matchValue({ operator, first, second }: WorkbookPivotValueFilter, value: number): boolean {
  switch (operator) {
    case "equal": return value === first;
    case "notEqual": return value !== first;
    case "greaterThan": return value > first;
    case "greaterThanOrEqual": return value >= first;
    case "lessThan": return value < first;
    case "lessThanOrEqual": return value <= first;
    case "between": return value >= first && value <= second!;
    case "notBetween": return value < first || value > second!;
  }
}

/** @param values - Sibling scores in chosen rank order. @param filter - Top or bottom rule.
 * @returns Number of entries through the first score reaching the limit. */
function rankLength(values: readonly (readonly [key: string, score: number])[], { unit, count }: WorkbookPivotRankFilter): number {
  if (unit === "items") return Math.min(count, values.length);
  const target = unit === "sum" ? count : values.reduce((sum, [, value]) => sum + value, 0) * (count / 100);
  if (!Number.isFinite(target)) throw new WorkbookError("invalid-input", "透视表排名基数超出数值范围。");
  let cumulative = 0;
  const reached = values.findIndex(([, value]) => {
    cumulative += value;
    return cumulative >= target;
  });
  return reached < 0 ? values.length : reached + 1;
}

/** @param scores - Aggregation of this field within each parent and the current filter results.
 * @param filter - Validated comparison or ranking. @returns Prefixes retained by this rule, including cutoff ties. */
export function selectWorkbookPivotMeasureGroups(scores: ReadonlyMap<string, WorkbookPivotMeasureScore>, filter: WorkbookPivotMeasureFilter): ReadonlySet<string> {
  const keep = new Set<string>();
  if (filter.kind === "value") {
    for (const [key, { value }] of scores) if (value !== null && matchValue(filter, value)) keep.add(key);
    return keep;
  }

  const siblings = new Map<string, [string, number][]>();
  for (const [key, { parent, value }] of scores) {
    if (value === null) continue;
    const group = siblings.get(parent);
    if (group) group.push([key, value]);
    else siblings.set(parent, [[key, value]]);
  }
  const direction = filter.order === "top" ? -1 : 1;
  for (const group of siblings.values()) {
    group.sort((a, b) => direction * (a[1] - b[1]));
    const length = rankLength(group, filter), boundary = group[length - 1]![1];
    for (let index = 0; index < group.length; index++) {
      const [key, value] = group[index]!;
      if (index >= length && value !== boundary) break;
      keep.add(key);
    }
  }
  return keep;
}
