import { workbookPivotKey } from "./cache";
import { workbookPivotPrefixKey } from "./field-settings/measure/scores";
import type { WorkbookPivotMeasureScore, WorkbookPivotMeasureScores } from "./field-settings/types";
import { compareWorkbookPivotMembers } from "./field-settings/labels";
import type { WorkbookPivotGroup, WorkbookPivotLayout, WorkbookPivotValue } from "./types";

/** One member under an exact prefix of grouping fields. */
interface AxisItem {
  /** Children in source order, keyed by their typed value. */
  readonly children: Map<string, AxisItem>;
  /** Grouping prefix represented by this node. */
  readonly group: WorkbookPivotGroup;
  /** Whether this prefix occupies a worksheet slot. */
  readonly visible: boolean;
  /** Earlier prefix on the same axis. */
  readonly parent?: AxisItem;
}

const total: WorkbookPivotGroup = { items: [], total: true };
const singleton: WorkbookPivotGroup = { items: [], total: false };

/** @param layout - Current axis placements. @param levels - Each replaced field's contiguous expanded fields.
 * @returns Native axis with measure boundaries and subtotals projected together. */
export function expandWorkbookPivotFields(layout: WorkbookPivotLayout, levels: ReadonlyMap<number, readonly number[]>): WorkbookPivotLayout {
  const rowFields = layout.rowFields.flatMap(field => levels.get(field) ?? [field]);
  const columnFields = layout.columnFields.flatMap(field => levels.get(field) ?? [field]);
  const placement = layout.valuesAxis;
  const preceding = (placement?.axis === "row" ? layout.rowFields : layout.columnFields).slice(0, placement?.position ?? 0);
  const valuesAxis = placement && { axis: placement.axis, position: preceding.reduce((sum, field) => sum + (levels.get(field)?.length ?? 1), 0) };
  const subtotals = layout.subtotals?.flatMap(({ field, aggregate }) => (levels.get(field) ?? [field]).map(field => ({ field, aggregate })));
  const values = layout.values.map(value => {
    const display = value.display;
    if (display?.mode !== "percentOfParent") return value;
    const baseField = levels.get(display.baseField)?.[0] ?? display.baseField;
    return baseField === display.baseField ? value : { ...value, display: { ...display, baseField } };
  });
  return { ...layout, rowFields, columnFields, subtotals, valuesAxis, values };
}

/** @param base - Suggested derived caption. @param used - Case-folded field and measure names. @returns A reserved native name. */
export function allocateWorkbookPivotFieldName(base: string, used: Set<string>): string {
  let name = base.slice(0, 255), suffix = 2;
  while (used.has(name.toUpperCase())) {
    const ending = ` ${suffix++}`;
    name = base.slice(0, 255 - ending.length) + ending;
  }
  used.add(name.toUpperCase());
  return name;
}

/** @param layout - Canonical source layout. @param fields - One unexpanded axis. @returns Its native field count. */
export function expandedWorkbookPivotFieldCount(layout: WorkbookPivotLayout, fields: readonly number[]): number {
  return fields.length + (layout.dateGroups?.reduce((count, { field, units }) =>
    count + (fields.includes(field) ? units.length - 1 : 0), 0) ?? 0)
    + (layout.memberGroups?.reduce((count, { field, showMembers, parents }) =>
      count + (fields.includes(field) ? (parents?.length ?? 0) + Number(showMembers !== false) : 0), 0) ?? 0);
}

/** @param fields - One ordered group axis. @param layout - Subtotal and member ordering choices.
 * @param grandTotal - Whether the worksheet shows a grand total. @param member - Projection into the axis' field space.
 * @param displayDepths - Prefix depths required even when hidden. @param headingsFirst - Emit parent labels before child rows.
 * @param blankAfter - Row fields configured to add a separator after each group.
 * @returns Report groups and lookups for raw records and denominators. */
export function createWorkbookPivotAxis(fields: readonly number[], layout: WorkbookPivotLayout, grandTotal: boolean,
  member: (record: readonly WorkbookPivotValue[], field: number) => WorkbookPivotValue, displayDepths: ReadonlySet<number>, headingsFirst = false,
  blankAfter?: ReadonlySet<number>) {
  const collapsedByField = new Map(layout.collapsedItems?.map(({ field, items }) => [field, new Set(items.map(workbookPivotKey))]));
  const levels = fields.map((field, depth) => {
    const last = depth === fields.length - 1;
    const subtotal = last ? undefined : layout.subtotals?.find(item => item.field === field)?.aggregate;
    const order = layout.fieldItemOrder?.find(item => item.field === field)?.items;
    const sort = layout.fieldSettings?.find(setting => setting.field === field)?.sort;
    return { field, last, subtotal, sort, collapsedItems: collapsedByField.get(field), rank: order && new Map(order.map((value, index) => [workbookPivotKey(value), index])) };
  });
  const root: AxisItem = { children: new Map(), group: fields.length ? total : singleton, visible: !fields.length || grandTotal };
  const nodes = new Map<WorkbookPivotGroup, AxisItem>();
  let count = Number(root.visible);

  const summaryCache = new WeakMap<WorkbookPivotGroup, number | null>();

  /** @param group - One candidate group. @param values - Raw summaries for its field. @returns The candidate score, if any. */
  function score(group: WorkbookPivotGroup, values: ReadonlyMap<string, WorkbookPivotMeasureScore>): number | null {
    const cached = summaryCache.get(group);
    if (cached !== undefined) return cached;
    const value = values.get(workbookPivotPrefixKey(group.items))?.value ?? null;
    summaryCache.set(group, value);
    return value;
  }

  /** @param siblings - Members of a common prefix. @param depth - Position in the axis.
   * @param output - Ordered groups in the report's physical axis order. @param scores - Raw sorting values by dimension. */
  function append(siblings: ReadonlyMap<string, AxisItem>, depth: number, output: WorkbookPivotGroup[], scores?: WorkbookPivotMeasureScores): void {
    const { field, sort, rank } = levels[depth]!;
    const values = scores?.get(field);
    const ordered = siblings.size > 1 && (sort || rank) ? [...siblings.entries()].sort(([leftKey, left], [rightKey, right]) => {
      if (typeof sort === "string") return compareWorkbookPivotMembers(left.group.items[depth]!, right.group.items[depth]!, sort === "desc");
      if (values && sort) {
        const a = score(left.group, values), b = score(right.group, values);
        if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
        if (a !== b) return sort.direction === "desc" ? b - a : a - b;
      }
      return rank ? (rank.get(leftKey) ?? rank.size) - (rank.get(rightKey) ?? rank.size) : 0;
    }).map(([, item]) => item) : siblings.values();
    for (const { children, group, visible } of ordered) {
      if (visible && headingsFirst) output.push(group);
      if (children.size) append(children, depth + 1, output, scores);
      if (visible && !headingsFirst) output.push(group);
      // Carry the native prefix through measure projection. It identifies the gap without adding any statistics.
      if (blankAfter?.has(fields[depth]!)) output.push({ items: group.items, total: false, blank: true });
    }
  }

  return {
    grand: root.group,
    /** @param group - Visible member. @param depth - Length of the ancestor prefix. @returns Group used for that prefix. */
    ancestor(group: WorkbookPivotGroup, depth: number): WorkbookPivotGroup {
      let node = nodes.get(group) ?? root;
      while (node.parent && node.group.items.length > depth) node = node.parent;
      return node.group;
    },
    /** @returns Number of materialized axis slots, including all totals. */
    get count(): number { return count; },
    /** @param record - Raw input row. @returns Detail, subtotal and total groups this record contributes to. */
    include(record: readonly WorkbookPivotValue[]): readonly WorkbookPivotGroup[] {
      if (!fields.length) return [singleton];
      const groups: WorkbookPivotGroup[] = [];
      const items: WorkbookPivotValue[] = [];
      let parent = root;
      // Each prefix has independent membership. A subtotal receives the same input as its detail cell.
      for (const { field, last, subtotal, collapsedItems } of levels) {
        const value = member(record, field);
        const key = workbookPivotKey(value);
        items.push(value);
        let node = parent.children.get(key);
        if (!node) {
          const collapsed = !last && collapsedItems?.has(key);
          const heading = headingsFirst && !last && !subtotal && !collapsed;
          const group: WorkbookPivotGroup = { items: [...items], total: false, ...(subtotal && !collapsed && { subtotal }),
            ...(heading && { heading: true }), ...(collapsed && { collapsed: true }) };
          const visible = last || Boolean(subtotal) || heading || Boolean(collapsed);
          node = { children: new Map(), group, parent, visible };
          parent.children.set(key, node);
          if (displayDepths.size) nodes.set(group, node);
          if (visible) count++;
        }
        if (node.visible && !node.group.heading || displayDepths.has(items.length)) groups.push(node.group);
        // A closed prefix still receives every matching record. Its descendants cannot contribute to visible cells or totals.
        if (node.group.collapsed) break;
        parent = node;
      }
      if (grandTotal || displayDepths.has(0)) groups.push(total);
      return groups;
    },
    /** @param scores - Raw sorting values. @returns Groups in the native table's display order. */
    groups(scores?: WorkbookPivotMeasureScores): readonly WorkbookPivotGroup[] {
      if (!fields.length) return [singleton];
      const output: WorkbookPivotGroup[] = [];
      append(root.children, 0, output, scores);
      if (grandTotal) output.push(total);
      return output;
    }
  };
}
