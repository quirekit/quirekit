import { createTable, getCoreRowModel, getSortedRowModel } from "@tanstack/table-core";
import { tableSortPlan, type QuireKitTableColumn, type QuireKitTableSorting } from "@quirekit/ui/shared";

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
