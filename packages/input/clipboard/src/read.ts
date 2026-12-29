import type { Slice } from "@quirekit/pm";
import { resolveQuireClipboardView, transformQuirePastedSlice } from "./hooks";
import { parseQuireInternalClipboardSlice } from "./internal";
import { closeQuireCopiedIsolatingEnds } from "./isolating";
import { readQuireClipboardInternalData, stripQuireEmbeddedClipboardPayload } from "./embedded";
import { parseQuireClipboardHtmlData } from "./html";
import type { QuireClipboardParsedData, QuireClipboardSliceReadOptions } from "./types";

/**
 * Reads rich content before feature preparation and final slice transforms.
 * @param options - Editor schema and readable clipboard adapter.
 * @returns Private slice first, otherwise prepared external HTML; null without rich content.
 */
export function readQuireClipboardPasteData(options: QuireClipboardSliceReadOptions): QuireClipboardParsedData | null {
  const internal = parseQuireInternalClipboardSlice(readQuireClipboardInternalData(options.clipboardData), options.editor);
  if (internal && internal.size > 0) return { slice: closeQuireCopiedIsolatingEnds(internal) };
  const html = stripQuireEmbeddedClipboardPayload(options.clipboardData.getData("text/html"));
  return html.trim().length ? parseQuireClipboardHtmlData(html, options.editor) : null;
}

/**
 * Reads the richest compatible slice through the legacy transformed-slice API.
 * @param options - Editor schema and readable clipboard adapter.
 * @returns Parsed and transformed rich slice, or null when absent.
 */
export function readQuireClipboardSlice(options: QuireClipboardSliceReadOptions): Slice | null {
  const parsed = readQuireClipboardPasteData(options);
  return parsed ? transformQuirePastedSlice(parsed.slice, resolveQuireClipboardView(options.editor, options.view), false) : null;
}
