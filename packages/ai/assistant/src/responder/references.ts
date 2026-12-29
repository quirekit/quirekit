import type { AiChatEvidence, AiChatAttachment } from "@quirekit/ai-chat/session";
import type { QuireAiPiRunRequest } from "@quirekit/ai-orchestrator-pi";
import type { QuireAiReferenceQuery } from "@quirekit/ai-runtime";

const maxResult = 8000;

/** @param report - Successful picture references. @param files - Only files explicitly supplied to this request. @returns A bounded reader with no filesystem access. */
export function referencePictures(files: readonly AiChatAttachment[], report?: (source: AiChatEvidence) => void): NonNullable<QuireAiPiRunRequest["lookReference"]> {
  return async (file, pages, overview, signal) => {
    signal.throwIfAborted();
    const item = files[file - 1];
    if (!Number.isSafeInteger(file) || !item?.renderPages || item.kind !== "document" || !item.parts) {
      throw new Error("Choose an attachment marked for visual reading. Reattach the original if only text is available.");
    }
    const count = item.renderPages.physicalPages ? Number.MAX_SAFE_INTEGER : item.parts.length;
    if (!Array.isArray(pages) || !pages.length || pages.length > (overview ? 16 : 4) || new Set(pages).size !== pages.length ||
      pages.some(page => !Number.isSafeInteger(page) || page < 1 || page > count)) {
      throw new Error(`Choose distinct pages from 1${item.renderPages.physicalPages ? "" : " to " + count}, up to four individual pages or 16 in overview.`);
    }
    const images = await item.renderPages(pages, overview, signal);
    signal.throwIfAborted();
    if (images.length) for (const page of pages) report?.({ kind: "picture", fileId: item.id, name: item.name, part: page });
    return images;
  };
}


/** @param file - Attachment as sent. @returns Local sections, never the original binary. */
export function parts(file: AiChatAttachment) {
  return file.parts ?? [{ name: file.name, text: file.data }];
}

/** @param text - Plain text, possibly one long JSON line. @returns Addressable lines of bounded length. */
export function lines(text: string): string[] {
  return text.split(/\r?\n/u).flatMap(line => line.length <= 1000 ? [line] : line.match(/.{1,1000}/gsu) ?? []);
}

/**
 * @param file - One local reference.
 * @param start - One-based starting part.
 * @param count - Number of index entries.
 * @returns Compact, pageable table of contents.
 */
export function referenceIndex(file: AiChatAttachment, start = 1, count = 8): string {
  const all = parts(file);
  const shown = all.slice(start - 1, start - 1 + count);
  const entries = shown.map((part, index) => {
    const sample = part.text.slice(0, 256).replace(/\s+/gu, " ").trim().slice(0, 54);
    return `${start + index}. ${part.name.slice(0, 64)} · ${part.text.length} chars · ${sample}`;
  });
  return [`${all.length} parts`, ...entries, ...(start + shown.length <= all.length ? [`next from=${start + shown.length}`] : [])].join("\n");
}

/** @param cell - A1 address. @returns One-based column and row. */
export function coordinates(cell: string): [number, number] {
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/iu.exec(cell);
  if (!match) throw new Error("Use an A1 range such as B2:D10.");
  const column = [...match[1]!.toUpperCase()].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0);
  return [column, Number(match[2])];
}

/**
 * @param text - Extracted sparse worksheet rows.
 * @param range - Requested rectangle.
 * @returns Matching cells only, preserving addresses.
 */
export function rectangle(text: string, range: string): string {
  const [first, last, extra] = range.split(":");
  if (!first || extra !== undefined) throw new Error("Use a single A1 range.");
  const [left, top] = coordinates(first);
  const [right, bottom] = coordinates(last ?? first);
  if (right < left || bottom < top) throw new Error("Use the top left cell first.");
  return text.split("\n").map(row => row.split("\t").filter(value => {
    if (!value) return false;
    const [x, y] = coordinates(value.split("=", 1)[0]!);
    return x >= left && x <= right && y >= top && y <= bottom;
  }).join("\t")).filter(Boolean).join("\n");
}

/**
 * @param files - Immutable file list of one request. No lookup by filesystem path or URL.
 * @param query - One-based file and excerpt coordinates.
 * @param budget - Maximum text per part for this read.
 * @returns A bounded data payload with continuation information.
 */
export function readReference(files: readonly AiChatAttachment[], query: QuireAiReferenceQuery, budget = maxResult): string {
  const { file, part, from = 1, limit = 40, range } = query;
  if (![file, from, limit, part ?? 1].every(value => Number.isSafeInteger(value) && value > 0)) {
    throw new Error("File, part, from and limit must be positive integers.");
  }
  const target = files[file - 1];
  if (!target || target.kind === "image") throw new Error("Choose a text or document attachment in this request.");
  if (part === undefined && range === undefined) return referenceIndex(target, from, Math.min(limit, 40));
  if (range !== undefined && !range.trim()) throw new Error("Use a non-empty A1 range.");
  const section = parts(target)[(part ?? 1) - 1];
  if (!section) throw new Error("Missing part. Read the file index first.");
  if (range && !/\.xlsx$/iu.test(target.name)) throw new Error("Only worksheets accept an A1 range.");
  const data = lines(range ? rectangle(section.text, range) : section.text);
  const excerpt: string[] = [];
  let length = 0;
  for (const line of data.slice(from - 1, from - 1 + Math.min(100, limit))) {
    length += line.length + 1;
    if (excerpt.length && length > budget) break;
    excerpt.push(line);
  }
  const next = from + excerpt.length;
  return JSON.stringify({ file, part: part ?? 1, from, totalLines: data.length, ...(next <= data.length ? { next } : {}), data: excerpt });
}
