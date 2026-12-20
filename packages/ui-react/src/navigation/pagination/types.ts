import type {
  QuireKitPaginationLayoutItem, QuireKitPaginationPageChangeDetails, QuireKitPaginationPageSizeChangeDetails,
  QuireKitPaginationPageSlotProps, QuireKitPaginationSize, QuireKitPaginationSummarySlotProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** Pagination with optional compact display, summaries, size choices and jump input. */
export interface QuirePaginationProps extends Omit<ComponentPropsWithRef<"nav">, "id" | "children"> {
  /** Stable identifier for the pagination instance. */
  id?: string;
  /** Total number of results. */
  count: number;
  /** Accessible navigation name and context for the size and jump controls. */
  label?: string;
  /** Accessible name for the previous unit, such as a sheet or slide. */
  previousLabel?: string;
  /** Accessible name for the next unit, such as a sheet or slide. */
  nextLabel?: string;
  /** Controlled one-based page. */
  page?: number;
  /** Initial one-based page. */
  defaultPage?: number;
  /** Requested page and associated page size. */
  onPageChange?: (page: number, details: QuireKitPaginationPageChangeDetails) => void;
  /** Controlled results per page. */
  pageSize?: number;
  /** Initial results per page. */
  defaultPageSize?: number;
  /** Requested page size and change details. */
  onPageSizeChange?: (pageSize: number, details: QuireKitPaginationPageSizeChangeDetails) => void;
  /** Disable every interactive part. */
  disabled?: boolean;
  /** Candidate page sizes, always augmented with the current size. */
  pageSizeOptions?: readonly number[];
  /** Number of pages on each side of the current page. */
  siblingCount?: number;
  /** Parts in reading order. */
  layout?: readonly QuireKitPaginationLayoutItem[];
  /** Control size. */
  size?: QuireKitPaginationSize;
  /** Custom page number. */
  renderPage?: (context: QuireKitPaginationPageSlotProps) => ReactNode;
  /** Replace the overflow mark. */
  ellipsis?: ReactNode;
  /** Replace the previous-page icon. */
  previous?: ReactNode;
  /** Replace the next-page icon. */
  next?: ReactNode;
  /** Custom item count summary. */
  renderSummary?: (context: QuireKitPaginationSummarySlotProps) => ReactNode;
  /** Custom one-based item range. */
  renderRange?: (context: QuireKitPaginationSummarySlotProps) => ReactNode;
}
