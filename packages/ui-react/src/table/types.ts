import type { QuireKitTableProps, QuireKitTableCellContext, QuireKitTableHeaderContext, QuireKitTableSorting } from "@quirekit/ui/shared";
import type { ReactNode } from "react";

/** Host-owned pagination and optional client ordering and row selection. */
export interface QuireTableProps<Row> extends QuireKitTableProps<Row> {
  /** Next single-column order, or null for the original order. */
  onSortingChange?: (value: QuireKitTableSorting | null) => void;
  /** Selection across all pages, preserving unavailable rows. */
  onSelectedKeysChange?: (keys: string[]) => void;
  /** Default column renderer. */
  renderCell?: (scope: QuireKitTableCellContext<Row>) => ReactNode;
  /** Default heading renderer. */
  renderHeader?: (scope: QuireKitTableHeaderContext<Row>) => ReactNode;
  /** Specific body renderers by column id. */
  cells?: Record<string, (scope: QuireKitTableCellContext<Row>) => ReactNode>;
  /** Specific heading renderers by column id. */
  headers?: Record<string, (scope: QuireKitTableHeaderContext<Row>) => ReactNode>;
  /** No results. */
  empty?: ReactNode;
  /** First-load content. */
  loadingContent?: ReactNode;
  /** Pagination and summary. */
  footer?: ReactNode;
}
