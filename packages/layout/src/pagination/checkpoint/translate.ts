import type { QuirePageColumnFragment, QuirePageFragment } from "../types";
import type {
  QuireMeasuredContainer,
  QuireMeasuredContainerSourceFragment
} from "../container";
import { isQuirePaginationItemAnchorAligned } from "./checkpoint";
import type {
  QuirePaginationCheckpoint,
  QuirePaginationCheckpointDelta,
  QuirePaginationItemAnchor,
  QuirePaginationPageRecord
} from "./types";

/**
 * Translates one retained page record into the current measured flow.
 *
 * @param record - Retained page record.
 * @param delta - Proven uniform translation.
 * @returns Translated page record.
 */
export function translateQuirePaginationPageRecord(
  record: QuirePaginationPageRecord,
  delta: QuirePaginationCheckpointDelta
): QuirePaginationPageRecord {
  return {
    fragment: translateQuirePaginationPageFragment(record.fragment, delta),
    start: translateQuirePaginationCheckpoint(record.start, delta),
    end: record.end === null ? null : translateQuirePaginationCheckpoint(record.end, delta),
    ...(record.endItem === undefined
      ? {}
      : { endItem: translateQuirePaginationItemAnchor(record.endItem, delta) }),
    ...(record.lookahead === undefined
      ? {}
      : { lookahead: translateQuirePaginationItemAnchor(record.lookahead, delta) })
  };
}

/**
 * Checks whether a retained record, once translated, points at current measured items.
 *
 * @param record - Retained record in the coordinates of the previous stream.
 * @param container - Current measured container.
 * @param delta - Translation the record would receive.
 * @returns Whether every retained item anchor lands on an identical current item.
 */
export function isQuirePaginationPageRecordAligned(
  record: QuirePaginationPageRecord,
  container: QuireMeasuredContainer,
  delta: QuirePaginationCheckpointDelta
): boolean {
  return isQuirePaginationItemAnchorAligned(record.start.nextItem, container, delta) &&
    (record.end === null || isQuirePaginationItemAnchorAligned(record.end.nextItem, container, delta)) &&
    (record.endItem === undefined ||
      isQuirePaginationItemAnchorAligned(record.endItem, container, delta)) &&
    (record.lookahead === undefined ||
      isQuirePaginationItemAnchorAligned(record.lookahead, container, delta));
}

/**
 * Checks whether one record carries an opaque continuation payload.
 *
 * @param record - Candidate retained record.
 * @returns Whether its boundaries or page end carry continuation state.
 */
export function hasQuirePaginationContinuationState(record: QuirePaginationPageRecord): boolean {
  return record.start.continuationState !== undefined ||
    record.end?.continuationState !== undefined ||
    record.fragment.endInfo.continuationState !== undefined;
}

/**
 * Translates one retained page fragment's document and source-flow identities.
 *
 * Page-space rectangles stay fixed because convergence requires the same page
 * index and geometry key.
 *
 * @param fragment - Retained page fragment.
 * @param delta - Proven uniform translation.
 * @returns Translated page fragment.
 */
function translateQuirePaginationPageFragment(
  fragment: QuirePageFragment,
  delta: QuirePaginationCheckpointDelta
): QuirePageFragment {
  return {
    ...fragment,
    range: {
      from: fragment.range.from + delta.range,
      to: fragment.range.to + delta.range
    },
    ...(fragment.sourceFlowY === undefined
      ? {}
      : { sourceFlowY: fragment.sourceFlowY + delta.flow }),
    ...(fragment.sourceFragments === undefined
      ? {}
      : {
          sourceFragments: fragment.sourceFragments.map((source) =>
            translateQuirePaginationSourceFragment(source, delta)
          )
        }),
    ...(fragment.columns === undefined
      ? {}
      : {
          columns: fragment.columns.map((column) =>
            translateQuirePaginationColumnFragment(column, delta)
          )
        })
  };
}

/**
 * Translates one retained column's document and source-flow identities.
 *
 * @param column - Retained column fragment.
 * @param delta - Proven uniform translation.
 * @returns Translated column fragment.
 */
function translateQuirePaginationColumnFragment(
  column: QuirePageColumnFragment,
  delta: QuirePaginationCheckpointDelta
): QuirePageColumnFragment {
  return {
    ...column,
    range: {
      from: column.range.from + delta.range,
      to: column.range.to + delta.range
    },
    ...(column.sourceFlowY === undefined
      ? {}
      : { sourceFlowY: column.sourceFlowY + delta.flow }),
    ...(column.sourceFragments === undefined
      ? {}
      : {
          sourceFragments: column.sourceFragments.map((source) =>
            translateQuirePaginationSourceFragment(source, delta)
          )
        })
  };
}

/**
 * Translates one retained source fragment.
 *
 * @param source - Retained source fragment.
 * @param delta - Proven uniform translation.
 * @returns Translated source fragment.
 */
function translateQuirePaginationSourceFragment(
  source: QuireMeasuredContainerSourceFragment,
  delta: QuirePaginationCheckpointDelta
): QuireMeasuredContainerSourceFragment {
  return {
    ...source,
    ...(source.originOwnerPos === undefined
      ? {}
      : { originOwnerPos: source.originOwnerPos + delta.range }),
    range: {
      from: source.range.from + delta.range,
      to: source.range.to + delta.range
    },
    flowTop: source.flowTop + delta.flow,
    flowBottom: source.flowBottom + delta.flow
  };
}

/**
 * Translates one checkpoint and its measured-item anchor.
 *
 * @param checkpoint - Retained checkpoint.
 * @param delta - Proven uniform translation.
 * @returns Translated checkpoint.
 */
function translateQuirePaginationCheckpoint(
  checkpoint: QuirePaginationCheckpoint,
  delta: QuirePaginationCheckpointDelta
): QuirePaginationCheckpoint {
  return {
    ...checkpoint,
    nextItem: translateQuirePaginationItemAnchor(checkpoint.nextItem, delta)
  };
}

/**
 * Translates one measured-item anchor.
 *
 * @param anchor - Retained anchor.
 * @param delta - Proven uniform translation.
 * @returns Translated anchor.
 */
function translateQuirePaginationItemAnchor(
  anchor: QuirePaginationItemAnchor,
  delta: QuirePaginationCheckpointDelta
): QuirePaginationItemAnchor {
  return {
    ...anchor,
    index: anchor.index + delta.itemIndex,
    rangeFrom: anchor.rangeFrom + delta.range,
    rangeTo: anchor.rangeTo + delta.range,
    ...(anchor.flowTop === undefined ? {} : { flowTop: anchor.flowTop + delta.flow }),
    ...(anchor.flowBottom === undefined
      ? {}
      : { flowBottom: anchor.flowBottom + delta.flow })
  };
}
