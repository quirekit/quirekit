import type {
  OFDAssignedDocument,
  OFDAssignedPage,
  OFDAssignedTemplatePage,
  OFDPaperSize
} from "../types";

/** Default paper of each document being written; every page consults it. */
const defaults = new WeakMap<OFDAssignedDocument, OFDPaperSize>();

/**
 * Chooses the document's default paper: the size most pages use, the first page's on a tie (GB/T 42133 6.2.3 a).
 * @param document - Assigned document.
 * @returns Paper size written as the document `PageArea`.
 */
export function ofdDefaultPaperSize(document: OFDAssignedDocument): OFDPaperSize {
  const cached = defaults.get(document);
  if (cached) {
    return cached;
  }

  const counts = new Map<string, { size: OFDPaperSize; count: number }>();

  for (const page of document.pages) {
    const { width, height } = page.source.options;
    const key = `${width} ${height}`;
    const entry = counts.get(key) ?? { size: { width, height }, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }

  let best: { size: OFDPaperSize; count: number } | undefined;

  for (const entry of counts.values()) {
    if (!best || entry.count > best.count) {
      best = entry;
    }
  }

  defaults.set(document, best!.size);
  return best!.size;
}

/**
 * Decides whether a page writes its own `Area`. A page that only repeats the document default inherits it instead;
 * a page whose templates declare an area keeps its own, since the template's area would otherwise apply.
 * @param page - Page or template page.
 * @param document - Assigned document.
 * @returns Whether `Area` is written.
 */
export function ofdWritesPageArea(
  page: OFDAssignedPage | OFDAssignedTemplatePage,
  document: OFDAssignedDocument
): boolean {
  if (ownsArea(page, document)) {
    return true;
  }
  if (!("templates" in page.source)) {
    return false;
  }
  return page.source.templates.some(reference => {
    const template = document.templates.find(
      candidate => candidate.source.templateIdentity === reference.templateIdentity
    );
    return template !== undefined && ownsArea(template, document);
  });
}

/**
 * @param page - Page or template page.
 * @param document - Assigned document.
 * @returns Whether its paper or body box differs from what the document default gives.
 */
function ownsArea(
  page: OFDAssignedPage | OFDAssignedTemplatePage,
  document: OFDAssignedDocument
): boolean {
  const options = page.source.options;
  const paper = ofdDefaultPaperSize(document);
  return (
    ("contentBox" in options && options.contentBox !== undefined) ||
    options.width !== paper.width ||
    options.height !== paper.height
  );
}
