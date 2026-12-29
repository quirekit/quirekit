import type { QuirePageEndInfo, QuirePageFragment } from "./types";
import { findQuireMeasuredBreakReadEnd, readQuireMeasuredItemList } from "./container";
import {
  createQuirePaginationCheckpoint,
  findQuirePaginationCheckpointConvergence,
  type QuirePaginationCheckpoint
} from "./checkpoint";
import {
  commitQuirePaginationCheckpointStream,
  createQuirePaginationPageRecord
} from "./page-driver/checkpoint-stream";
import { createQuireDrivenPageFragment, paginateQuireDrivenPage } from "./page-driver/page-pass";
import { appendQuireRemainingNotePages, hasQuirePageNotes } from "./page-driver/note-pages";
import { prepareQuirePaginationDrive } from "./page-driver/resume";
import type {
  QuireMeasuredContainerDriveContinuation,
  QuireMeasuredContainerDriveResult,
  QuireMeasuredContainerPageDriveOptions
} from "./page-driver/index";

/**
 * Drives one measured container across pages with the single pagination routine.
 *
 * The driver owns page transitions and the routine owns one page fragment, exactly
 * as in mature page-driven engines (see
 * `docs/research/canvas-pagination-algorithm.md`). Because the driver simply
 * resumes the routine from `nextIndex` on the next page, a container that spills
 * mid-way keeps its continuation page open: the routine continues consuming the
 * following items on that page, so a split paragraph's tail and the next block
 * share a page instead of stranding a lone trailing line.
 *
 * A retained checkpoint stream may supply an unchanged page prefix. After each
 * recomputed page, the driver compares the newly produced boundary with the old
 * stream once the boundary lies behind the dirty range. Stable item identity plus
 * one proven index/range/flow translation lets the old suffix be translated and
 * reused; geometry or continuation-state changes keep driving pages normally. The checkpoint store never becomes another page
 * owner: page progression and convergence stay in this function.
 *
 * @param options - Container, page geometry, and optional resume/stop window.
 * @returns Page fragments produced this pass and a continuation when paused.
 */
export function driveQuireMeasuredContainerPages(
  options: QuireMeasuredContainerPageDriveOptions
): QuireMeasuredContainerDriveResult {
  const { container, stopAfterPageIndex } = options;
  const prepared = prepareQuirePaginationDrive(options);
  const { geometryKey, fragments, records, reusePlan } = prepared;
  let startIndex = prepared.startIndex;
  let pageIndex = prepared.pageIndex;
  let isPageTop = prepared.isPageTop;
  let endInfo: QuirePageEndInfo = prepared.endInfo;
  let recomputedPages = 0;
  const items = readQuireMeasuredItemList(container);
  const convergenceWork = { attempts: 0, checked: 0 };
  /**
   * Records the page that ends the container and commits the complete stream.
   *
   * @param fragment - Last page fragment.
   * @param start - Checkpoint the page started from.
   * @param endItemIndex - Index of the last item the page accepted.
   */
  const finish = (fragment: QuirePageFragment, start: QuirePaginationCheckpoint, endItemIndex: number): void => {
    records.push(createQuirePaginationPageRecord({ container, fragment, start, end: null, endItemIndex }));
    commitQuirePaginationCheckpointStream({
      options,
      geometryKey,
      records,
      recomputedPages,
      suffixPagesReused: 0,
      convergenceAttempted: reusePlan !== null,
      convergenceWork
    });
  };

  while (startIndex < items.length) {
    const pageStart = createQuirePaginationCheckpoint({
      container,
      nextItemIndex: startIndex,
      pageIndex,
      isPageTop,
      endInfo,
      geometryKey
    });
    if (pageStart === undefined) {
      break;
    }

    const pass = paginateQuireDrivenPage(options, { startIndex, pageIndex, isPageTop, endInfo });
    const { result } = pass;
    if (result.kind === "backtrack") {
      // Widow/orphan backtrack is a future slice; stop rather than spin until
      // the parent driver owns a typed previous-page rebuild request.
      break;
    }

    const pageFragment = createQuireDrivenPageFragment(options, startIndex, pageIndex, pass, result);
    fragments.push(pageFragment);
    recomputedPages += 1;

    if (result.kind === "done") {
      finish(pageFragment, pageStart, result.nextIndex - 1);
      break;
    }

    // Indivisible leaf items always advance (place-and-overflow at page top), so a
    // non-advancing spill there is pathological; force progress to keep the loop
    // total. Below a page top, an empty spill legitimately defers to the next page,
    // and a page that placed notes made progress without the item.
    const nextStartIndex = result.nextIndex > startIndex || !isPageTop || hasQuirePageNotes(pageFragment)
      ? result.nextIndex
      : startIndex + 1;
    const nextPageIndex = pageIndex + 1;
    if (nextStartIndex >= items.length) {
      finish(pageFragment, pageStart, Math.min(items.length - 1, result.nextIndex - 1));
      break;
    }

    const resume: QuireMeasuredContainerDriveContinuation = {
      startIndex: nextStartIndex,
      pageIndex: nextPageIndex,
      isPageTop: true,
      endInfo: result.endInfo
    };
    const pageEnd = createQuirePaginationCheckpoint({
      container,
      nextItemIndex: nextStartIndex,
      pageIndex: nextPageIndex,
      isPageTop: true,
      endInfo: result.endInfo,
      geometryKey
    });
    if (pageEnd === undefined) {
      break;
    }
    records.push(createQuirePaginationPageRecord({
      container,
      fragment: pageFragment,
      start: pageStart,
      end: pageEnd,
      endItemIndex: result.nextIndex - 1,
      readEndIndex: findQuireMeasuredBreakReadEnd(items, nextStartIndex, Math.max(options.widows ?? 1, options.orphans ?? 1))
    }));

    const convergence = reusePlan === null
      ? null
      : findQuirePaginationCheckpointConvergence({
          checkpoint: pageEnd,
          container,
          previous: reusePlan.previous,
          dirtyRange: options.dirtyRange!,
          work: convergenceWork
        });
    if (convergence !== null) {
      for (let index = 0; index < convergence.suffix.length; index += 1) {
        const record = convergence.suffix[index]!;
        records.push(record);
        fragments.push(record.fragment);
      }
      commitQuirePaginationCheckpointStream({
        options,
        geometryKey,
        records,
        recomputedPages,
        suffixPagesReused: convergence.suffix.length,
        convergenceAttempted: true,
        convergenceWork
      });
      return { fragments: appendQuireRemainingNotePages(options, fragments), continuation: null };
    }

    startIndex = nextStartIndex;
    endInfo = result.endInfo;
    pageIndex = nextPageIndex;
    isPageTop = true;

    if (stopAfterPageIndex !== undefined && pageIndex > stopAfterPageIndex) {
      return { fragments, continuation: resume };
    }
  }

  return { fragments: appendQuireRemainingNotePages(options, fragments), continuation: null };
}

export type {
  QuireMeasuredContainerDriveContinuation,
  QuireMeasuredContainerDriveResult,
  QuireMeasuredContainerPageDriveOptions
} from "./page-driver/index";
