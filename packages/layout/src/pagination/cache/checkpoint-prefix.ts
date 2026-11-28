import type { QuireMeasuredContainer } from "../container";
import {
  isQuirePaginationItemAnchorAligned,
  rebaseQuirePaginationCheckpoint,
  type QuirePaginationCheckpointStoreReadOptions,
  type QuirePaginationPageRecord
} from "../checkpoint";

/**
 * Collects the leading pages of a retained stream that an edit cannot have changed.
 *
 * A page qualifies while it ends before the dirty range, the items its break
 * decision read end before it too, and its item anchors still name the same
 * items of the current container. The first page that fails ends the prefix.
 *
 * @param records - Retained page stream in page order.
 * @param options - Current measured container and dirty range.
 * @returns Unchanged leading pages with their end checkpoints rebased onto the current container.
 */
export function collectQuirePaginationPrefixRecords(
  records: readonly QuirePaginationPageRecord[],
  options: QuirePaginationCheckpointStoreReadOptions
): QuirePaginationPageRecord[] {
  const prefix: QuirePaginationPageRecord[] = [];
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index]!;
    if (record.fragment.range.to > options.dirtyRange.from) {
      break;
    }
    // The page also depends on the items its break decision read behind it.
    if (record.lookahead !== undefined && record.lookahead.rangeTo > options.dirtyRange.from) {
      break;
    }
    if (!isQuirePaginationPrefixPageAligned(record, options.container)) {
      break;
    }
    if (record.end === null) {
      break;
    }
    const rebasedEnd = rebaseQuirePaginationCheckpoint(
      record.end,
      options.container,
      (record.endItem?.index ?? record.start.nextItem.index) + 1
    );
    if (rebasedEnd === undefined) {
      break;
    }
    prefix.push({ ...record, end: rebasedEnd });
  }
  return prefix;
}

/**
 * Checks whether all measured-item anchors in one retained page still align.
 *
 * @param record - Retained page record.
 * @param container - Current measured container.
 * @returns Whether the page boundary, the final accepted item and the last item its break read still align.
 */
function isQuirePaginationPrefixPageAligned(
  record: QuirePaginationPageRecord,
  container: QuireMeasuredContainer
): boolean {
  return isQuirePaginationItemAnchorAligned(record.start.nextItem, container) &&
    (record.endItem === undefined ||
      isQuirePaginationItemAnchorAligned(record.endItem, container)) &&
    (record.lookahead === undefined ||
      isQuirePaginationItemAnchorAligned(record.lookahead, container));
}
