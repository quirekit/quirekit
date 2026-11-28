import type { QuireDocumentRange } from "@quirekit/renderer";
import { readQuireMeasuredItemList, type QuireMeasuredContainer } from "../container";
import { compareQuirePaginationCheckpoints } from "./equality";
import {
  hasQuirePaginationContinuationState,
  isQuirePaginationPageRecordAligned,
  translateQuirePaginationPageRecord
} from "./translate";
import type {
  QuirePaginationCheckpoint,
  QuirePaginationCheckpointConvergence,
  QuirePaginationConvergenceWork,
  QuirePaginationPageRecord
} from "./types";

/**
 * Finds and translates the retained suffix after one converged page boundary.
 *
 * A boundary can only converge behind the dirty range. Its retained suffix is
 * verified in place first, reading anchors and current items without building
 * anything; the records are translated once, after every one of them lined up.
 *
 * @param options - Current checkpoint, measured container, dirty range, and previous stream.
 * @returns Translated suffix, or null when the boundary is not equivalent.
 */
export function findQuirePaginationCheckpointConvergence(options: {
  /** Checkpoint produced after the newly recomputed page. */
  readonly checkpoint: QuirePaginationCheckpoint;
  /** Current measured container. */
  readonly container: QuireMeasuredContainer;
  /** Previous complete page stream. */
  readonly previous: readonly QuirePaginationPageRecord[];
  /** Changed document range of this pass. */
  readonly dirtyRange: QuireDocumentRange;
  /** Receives the verification work of this call. */
  readonly work?: QuirePaginationConvergenceWork | undefined;
}): QuirePaginationCheckpointConvergence | null {
  const { checkpoint, container, previous } = options;
  if (!startsBehindQuireDirtyRange(container, checkpoint.nextItem.index, options.dirtyRange)) {
    return null;
  }
  const previousIndex = findQuirePreviousRecordIndex(previous, checkpoint.pageIndex);
  if (previousIndex < 0 || previousIndex + 1 >= previous.length) {
    return null;
  }

  const previousCheckpoint = previous[previousIndex]!.end;
  if (previousCheckpoint === null) {
    return null;
  }

  const delta = compareQuirePaginationCheckpoints(previousCheckpoint, checkpoint);
  if (delta === null) {
    return null;
  }

  // A record that failed under this translation fails again for every earlier
  // boundary with the same translation, so a pass verifies each record once per translation.
  const work = options.work;
  const failure = work?.failure;
  if (failure !== undefined && failure.recordIndex > previousIndex && failure.delta.itemIndex === delta.itemIndex
    && failure.delta.range === delta.range && failure.delta.flow === delta.flow) {
    return null;
  }
  if (work !== undefined) work.attempts += 1;
  const moved = delta.range !== 0 || delta.flow !== 0;
  for (let index = previousIndex + 1; index < previous.length; index += 1) {
    const record = previous[index]!;
    if (work !== undefined) work.checked += 1;
    if ((moved && hasQuirePaginationContinuationState(record))
      || !isQuirePaginationPageRecordAligned(record, container, delta)) {
      if (work !== undefined) work.failure = { delta, recordIndex: index };
      return null;
    }
  }

  const suffix: QuirePaginationPageRecord[] = [];
  for (let index = previousIndex + 1; index < previous.length; index += 1) {
    suffix.push(translateQuirePaginationPageRecord(previous[index]!, delta));
  }
  return { delta, suffix };
}

/**
 * Tests whether a boundary item and the group it continues start behind the dirty range.
 *
 * Content behind the dirty range is the previous content moved uniformly. An
 * item ahead of its end still has changed content behind it, and a later line
 * of an edited paragraph may have re-wrapped although its position lines up.
 *
 * @param container - Current measured container.
 * @param index - First item behind the candidate boundary.
 * @param dirtyRange - Changed document range of this pass.
 * @returns Whether convergence may be attempted at this boundary.
 */
function startsBehindQuireDirtyRange(
  container: QuireMeasuredContainer,
  index: number,
  dirtyRange: QuireDocumentRange
): boolean {
  const items = readQuireMeasuredItemList(container);
  const item = items.at(index);
  if (item === undefined || item.range.from < dirtyRange.to) {
    return false;
  }
  if (item.group === undefined) {
    return true;
  }
  for (let start = index; start > 0 && items.at(start - 1)!.group === item.group; start -= 1) {
    if (items.at(start - 1)!.range.from < dirtyRange.to) {
      return false;
    }
  }
  return true;
}

/**
 * Finds the previous record that ends where the given page begins.
 *
 * @param previous - Previous page stream in page order.
 * @param pageIndex - Page that the candidate boundary opens.
 * @returns Index of the record ending at that page, or -1.
 */
function findQuirePreviousRecordIndex(
  previous: readonly QuirePaginationPageRecord[],
  pageIndex: number
): number {
  // A complete stream stores page n at index n, so the record before the boundary is one back.
  if (previous[pageIndex - 1]?.end?.pageIndex === pageIndex) {
    return pageIndex - 1;
  }
  return previous.findIndex((record) => record.end?.pageIndex === pageIndex);
}
