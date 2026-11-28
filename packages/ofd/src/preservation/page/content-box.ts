import type { OFDBox } from "../../model/types";
import type { SourceBase } from "../model/types";
import { readSourceCustomData, setSourceCustomData } from "../structure/custom-data";

/**
 * Business namespace holding page content boxes. Readers such as WPS draw only what lies inside a page's ContentBox,
 * hiding margins, headers and footers, so content boxes written here stay out of the page XML.
 */
export const ofdContentBoxNamespace = "https://quirekit.dev/ofd/content-box/1";

/** Parsed records by payload text, so repeated page-area reads parse each revision once. */
const parsed = new Map<string, ReadonlyMap<string, OFDBox>>();

/**
 * Reads the content boxes a Document records.
 * @param base - Current source graph.
 * @param documentPath - Owning Document entry.
 * @returns Content box by page ID; empty when absent or unreadable, so pages fall back to their own ContentBox.
 */
export function readSourceContentBoxes(
  base: SourceBase,
  documentPath: string
): ReadonlyMap<string, OFDBox> {
  let known = read.get(base);
  if (!known) {
    read.set(base, (known = new Map()));
  }

  let boxes = known.get(documentPath);

  if (!boxes) {
    known.set(documentPath, (boxes = readContentBoxes(base, documentPath)));
  }
  return boxes;
}

/** Records already read from one immutable source graph; every page's area read consults them. */
const read = new WeakMap<SourceBase, Map<string, ReadonlyMap<string, OFDBox>>>();

/**
 * @param base - Current source graph.
 * @param documentPath - Owning Document entry.
 * @returns Content boxes as `readSourceContentBoxes` describes them.
 */
function readContentBoxes(base: SourceBase, documentPath: string): ReadonlyMap<string, OFDBox> {
  let text: string | undefined;

  try {
    text = readSourceCustomData(base, documentPath, ofdContentBoxNamespace);
  } catch {
    return new Map();
  }
  if (text === undefined) {
    return new Map();
  }

  let boxes = parsed.get(text);

  if (!boxes) {
    boxes = parseContentBoxes(text);
    if (parsed.size > 32) {
      parsed.clear();
    }
    parsed.set(text, boxes);
  }
  return boxes;
}

/**
 * Records one page's content box, or forgets it, keeping every other page's.
 * @param base - Current source graph.
 * @param documentPath - Owning Document entry.
 * @param pageId - Page ID.
 * @param box - Content box, or undefined to remove the page's entry.
 * @param entries - Transaction-owned archive entries.
 */
export function writeSourceContentBox(
  base: SourceBase,
  documentPath: string,
  pageId: string,
  box: OFDBox | undefined,
  entries: Map<string, Uint8Array>
): void {
  const pages = new Map(readSourceContentBoxes(base, documentPath));

  if (box) {
    pages.set(pageId, box);
  } else if (!pages.delete(pageId)) {
    return;
  }

  const value = JSON.stringify({
    version: 1,
    pages: Object.fromEntries(
      [...pages].map(([id, item]) => [id, [item.x, item.y, item.width, item.height]])
    )
  });
  setSourceCustomData(
    base,
    { type: "set-custom-data", documentPath, namespace: ofdContentBoxNamespace, value },
    entries
  );
}

/**
 * @param text - Record payload.
 * @returns Valid page boxes; an unreadable record yields none.
 */
function parseContentBoxes(text: string): ReadonlyMap<string, OFDBox> {
  const boxes = new Map<string, OFDBox>();
  try {
    const record = JSON.parse(text) as { version?: unknown; pages?: Record<string, unknown> };
    if (record?.version !== 1 || typeof record.pages !== "object" || !record.pages) {
      return boxes;
    }
    for (const [id, value] of Object.entries(record.pages)) {
      if (
        !Array.isArray(value) ||
        value.length !== 4 ||
        !value.every(item => typeof item === "number" && Number.isFinite(item))
      ) {
        continue;
      }
      const [x, y, width, height] = value as number[];
      if (width! > 0 && height! > 0) {
        boxes.set(id, Object.freeze({ x: x!, y: y!, width: width!, height: height! }));
      }
    }
  } catch {
    boxes.clear();
  }
  return boxes;
}
