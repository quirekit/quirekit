import type { QuirePageModelProfile, QuirePageSection } from "../../../document-profile/types";
import type { QuireLayoutDocument } from "../../../layout/engine/types";
import { createQuirePaginatedDocumentRect } from "../../../layout/engine/pagination/document-rect";
import type { SectionLayoutProduct } from "./types";

/**
 * Checks whether a section may not follow the last page directly. Folios decide: two odd or two even ones cannot meet.
 * @param section - Model-neutral section handle; a terminal region counts physical sheets instead. @param acceptedPages - Number of physical sheets already accepted.
 * @param nextNumber - Folio after that of the last accepted page. @param pageModel - Page semantics owning the section's first folio.
 * @returns Whether exactly one blank sheet is needed before the section.
 */
export function needsSectionPaddingPage(section: QuirePageSection, acceptedPages: number, nextNumber: number, pageModel: Pick<QuirePageModelProfile, "continueNumbering" | "firstPageNumber">): boolean {
  if (acceptedPages === 0 || section.continuesPreviousPage || !(section.startPageParity ?? section.alternatesPageNumbers)) return false;
  if (section.terminalRegion) return (acceptedPages + 1) % 2 !== (section.startPageParity === "odd" ? 1 : 0);
  return (pageModel.firstPageNumber(pageModel.continueNumbering(section, nextNumber)) - nextNumber) % 2 !== 0;
}

/**
 * Extends the preceding section with one unpainted physical sheet.
 * @param product - Previous section's accepted source and retained projector. @param pageIndex - Document-global index of the new empty sheet.
 * @param y - Document-space paper origin, including the preceding page gap.
 * @returns Product with updated page facts, without new source or interaction nodes.
 */
export function appendSectionPaddingPage(product: SectionLayoutProduct, pageIndex: number, y: number): SectionLayoutProduct {
  const previous = product.document.pages.at(-1)!, dy = y - previous.pageRect.y;
  const bodyRect = { ...previous.bodyRect, y: previous.bodyRect.y + dy };
  const blank: QuireLayoutDocument["pages"][number] = {
    pageIndex, range: { from: previous.range.to, to: previous.range.to },
    pageRect: { ...previous.pageRect, y }, bodyRect,
    ...(previous.marginRect ? { marginRect: { ...previous.marginRect, y: previous.marginRect.y + dy } } : {}),
    rect: { ...bodyRect, height: 0 },
    sourceFlowY: (previous.sourceFlowY ?? previous.bodyRect.y) + (previous.sourceFlowHeight ?? previous.rect.height),
    sourceFlowHeight: 0,
    endInfo: previous.endInfo
  };
  /** @param document - Raw or already projected section. @returns The same products with an additional empty sheet. */
  const append = (document: QuireLayoutDocument): QuireLayoutDocument => {
    const pages = [...document.pages, blank];
    return { ...document, pages, rect: createQuirePaginatedDocumentRect(document.rect, pages) };
  };
  // Padding participates in pagination facts before convergence, but is attached
  // after the original projector so it cannot duplicate page bands or hit targets.
  return {
    ...product,
    document: append(product.document),
    ...(product.paginationTextSources === undefined ? {} : {
      paginationTextSources: product.paginationTextSources.map(source => ({ ...source, paginatedDocument: append(source.paginatedDocument) }))
    }),
    projectDocument: options => append(product.projectDocument(options))
  };
}
