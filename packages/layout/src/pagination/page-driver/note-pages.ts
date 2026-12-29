import { hasQuirePendingNotes, readQuireMeasuredItemList } from "../container";
import type { QuirePageFragment } from "../types";
import { createQuireDrivenPageFragment, paginateQuireDrivenPage } from "./page-pass";
import type { QuireMeasuredContainerPageDriveOptions } from "./types";

/**
 * Tells whether a page or one of its columns places notes.
 *
 * @param page - Produced page fragment.
 * @returns Whether notes stand on the page.
 */
export function hasQuirePageNotes(page: QuirePageFragment): boolean {
  return page.notes !== undefined || page.columns?.some(column => column.notes !== undefined) === true;
}

/**
 * Appends pages for the notes still unfinished after the last body page.
 *
 * The pages derive from the last page's resume state alone, so retained page
 * streams keep only pages with body content. Every page places at least one
 * note part, which ends the loop.
 *
 * @param options - Drive options that produced the pages.
 * @param fragments - Complete body pages.
 * @returns Pages with the remaining notes; the input when none are left.
 */
export function appendQuireRemainingNotePages(
  options: QuireMeasuredContainerPageDriveOptions,
  fragments: readonly QuirePageFragment[]
): readonly QuirePageFragment[] {
  let last = fragments.at(-1);
  if (last === undefined || !hasQuirePendingNotes(last.endInfo)) return fragments;
  const pages = [...fragments];
  const startIndex = readQuireMeasuredItemList(options.container).length;
  while (hasQuirePendingNotes(last.endInfo)) {
    const pageIndex: number = last.pageIndex + 1;
    const pass = paginateQuireDrivenPage(options, { startIndex, pageIndex, isPageTop: true, endInfo: last.endInfo });
    if (pass.result.kind === "backtrack") break;
    const page = createQuireDrivenPageFragment(options, startIndex, pageIndex, pass, pass.result);
    if (!hasQuirePageNotes(page)) break;
    last = {
      ...page,
      ...(last.sourceFlowY === undefined ? {} : { sourceFlowY: last.sourceFlowY + (last.sourceFlowHeight ?? 0), sourceFlowHeight: 0 })
    };
    pages.push(last);
  }
  return pages;
}
