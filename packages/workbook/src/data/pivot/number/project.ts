import { WorkbookError } from "../../../model/error";
import { maximumWorkbookPivotCells } from "../cache";
import type { WorkbookPivotCache, WorkbookPivotLayout, WorkbookPivotValue } from "../types";
import { workbookPivotNumberSources } from "./model";
import { workbookPivotNumberBoundaries, workbookPivotNumberMember } from "./ranges";
import type { WorkbookPivotResolvedNumberField } from "./types";

/** @param cache - Original typed rows. @param layout - Layout after calendar projection.
 * @param baseMember - Projection for other axis fields. @param reserved - Members already allocated to calendar groups.
 * @returns Numeric field intervals and axis labels, leaving raw values available to filters, measures and details. */
export function projectWorkbookPivotNumbers(cache: WorkbookPivotCache, layout: WorkbookPivotLayout,
  baseMember: (record: readonly WorkbookPivotValue[], field: number) => WorkbookPivotValue, reserved: number) {
  if (!layout.numberGroups?.length) return { layout, numberFields: [], member: baseMember };
  const sources = workbookPivotNumberSources(cache);
  const numberFields: WorkbookPivotResolvedNumberField[] = [];
  const axes = new Map<number, { field: WorkbookPivotResolvedNumberField; edges: readonly number[] }>();
  let remaining = maximumWorkbookPivotCells - reserved;
  // The intervals occupy existing axis slots. The source cache retains the ungrouped numbers.
  for (const group of layout.numberGroups) {
    const { field, interval, labels } = group;
    const source = sources.get(field);
    if (!source) throw new WorkbookError("invalid-input", `「${cache.fields[field]}」需要完整的数值列才能分组。`);
    const start = group.start ?? source.minimum, end = group.end ?? source.maximum;
    const edges = workbookPivotNumberBoundaries(start, end, interval, remaining);
    const integer = source.integer && [start, end, interval].every(Number.isSafeInteger);
    const saved = labels && labels.start === start && labels.end === end && labels.integer === integer ? labels : undefined;
    const items = saved?.items ?? numberGroupLabels(edges, integer);
    const level = { field, start, end, interval, integer, items, order: saved?.order,
      autoStart: group.start === undefined, autoEnd: group.end === undefined };
    numberFields.push(level);
    axes.set(field, { field: level, edges });
    remaining -= items.length;
  }

  const fieldItemOrder = [...(layout.fieldItemOrder ?? []).filter(({ field }) => !axes.has(field)),
    ...numberFields.map(({ field, items, order }) => {
      if (!order) return { field, items };
      const placed = new Set(order);
      return { field, items: [...order.map(index => items[index]!), ...items.filter((_, index) => !placed.has(index))] };
    })];
  return { layout: { ...layout, fieldItemOrder }, numberFields,
    /** @param record - Original cached row. @param field - Expanded axis field. @returns Grouped or original member. */
    member(record: readonly WorkbookPivotValue[], field: number): WorkbookPivotValue {
      const axis = axes.get(field);
      return axis ? axis.field.items[workbookPivotNumberMember(record[field] as number, axis.edges)]! : baseMember(record, field);
    }
  };
}

/** @param edges - Resolved inclusive range and intermediate boundaries. @param integer - Whether labels count discrete values.
 * @returns Native labels with the lower and upper outliers in their fixed positions. */
function numberGroupLabels(edges: readonly number[], integer: boolean): readonly string[] {
  const labels = [`<${edges[0]}`];
  for (let index = 1; index < edges.length; index++) {
    const last = edges[index]! - Number(integer && index < edges.length - 1);
    labels.push(`${edges[index - 1]}-${last}`);
  }
  labels.push(`>${edges.at(-1)}`);
  return labels;
}
