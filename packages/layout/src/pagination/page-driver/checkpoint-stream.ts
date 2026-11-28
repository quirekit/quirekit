import type { QuirePageFragment } from "../types";
import type { QuireMeasuredContainer } from "../container";
import {
  createQuirePaginationItemAnchor,
  type QuirePaginationCheckpoint,
  type QuirePaginationConvergenceWork,
  type QuirePaginationPageRecord
} from "../checkpoint";
import type { QuireMeasuredContainerPageDriveOptions } from "./types";

/**
 * Creates one retained page record from authoritative page-driver products.
 *
 * @param options - Current container, page fragment, checkpoints, and end item.
 * @returns Retained page record.
 */
export function createQuirePaginationPageRecord(options: {
  /** Current measured container. */
  readonly container: QuireMeasuredContainer;
  /** Produced page fragment. */
  readonly fragment: QuirePageFragment;
  /** Incoming page checkpoint. */
  readonly start: QuirePaginationCheckpoint;
  /** Outgoing page checkpoint, or null for the terminal page. */
  readonly end: QuirePaginationCheckpoint | null;
  /** Last measured item accepted by the page. */
  readonly endItemIndex: number;
  /** Exclusive end of the items behind the page that its break decision may have read. */
  readonly readEndIndex?: number | undefined;
}): QuirePaginationPageRecord {
  const endItem = createQuirePaginationItemAnchor(options.container, options.endItemIndex);
  const lookahead = options.readEndIndex === undefined || options.readEndIndex - 1 <= options.endItemIndex
    ? undefined
    : createQuirePaginationItemAnchor(options.container, options.readEndIndex - 1);

  return {
    fragment: options.fragment,
    start: options.start,
    end: options.end,
    ...(endItem === undefined ? {} : { endItem }),
    ...(lookahead === undefined ? {} : { lookahead })
  };
}

/**
 * Commits a complete checkpoint stream when a store is present.
 *
 * @param input - Drive options, records, and convergence diagnostics.
 * @returns Nothing.
 */
export function commitQuirePaginationCheckpointStream(input: {
  /** Original page-drive options. */
  readonly options: QuireMeasuredContainerPageDriveOptions;
  /** Geometry and pagination-policy key. */
  readonly geometryKey: string;
  /** Complete current page stream. */
  readonly records: readonly QuirePaginationPageRecord[];
  /** Number of pages recomputed in this pass. */
  readonly recomputedPages: number;
  /** Number of suffix pages reused after convergence. */
  readonly suffixPagesReused: number;
  /** Whether a previous stream was available for convergence. */
  readonly convergenceAttempted: boolean;
  /** Boundaries verified against the previous stream and the page records read for it. */
  readonly convergenceWork: QuirePaginationConvergenceWork;
}): void {
  input.options.paginationCheckpointStore?.write({
    container: input.options.container,
    geometryKey: input.geometryKey,
    records: input.records,
    recomputedPages: input.recomputedPages,
    suffixPagesReused: input.suffixPagesReused,
    convergenceAttempted: input.convergenceAttempted,
    convergenceWork: input.convergenceWork
  });
}
