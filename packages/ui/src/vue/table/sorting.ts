import { createTable, getCoreRowModel, getSortedRowModel } from "@tanstack/vue-table";
import type { QuireKitTableColumn, QuireKitTableSorting } from "../../components/table";
import { tableSortPlan } from "../../components/table/order";
export { resolveTableSorting, nextTableSorting, tableColumnSortable } from "../../components/table/order";

/**
 * Orders complete data before a host slices it into pages. Original objects are retained.
 * @param rows - Complete filtered data, never just a server page.
 * @param columns - Columns with explicit ascending row comparators.
 * @param sorting - Requested single-column ordering, or null for input order.
 * @returns A new array in stable sorted order.
 */
export function sortTableRows<Row>(rows: readonly Row[], columns: readonly QuireKitTableColumn<Row>[], sorting: QuireKitTableSorting | null): Row[] {
  const options = tableSortPlan(rows, columns, sorting);
  if (!options) return [...rows];
  const engine = createTable<Row>({
    ...options, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel()
  });
  return engine.getRowModel().rows.map(row => row.original);
}
