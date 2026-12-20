import { v4 as uuid } from "uuid";
import { gridClipboardLimit } from "./payload";
import { writeClipboardTable } from "./html/write";
import { isGridClipboardImage, preferGridClipboardImage } from "./image";
import type { GridClipboardContent, GridClipboardWrite } from "./types";

/** Typed workbook payload for trusted native events. */
export const workbookGridClipboardMime = "application/x-quirekit-workbook";

/** Latest trusted native workbook copy in a document, at most the size of one clipboard transfer. */
const nativeCopies = new WeakMap<Document, { readonly id: string; readonly data: string; readonly text: string }>();

/** @param owner - Clipboard event owner. @param clipboard - Synchronous browser clipboard transfer.
 * @param payload - Already captured typed selection and its plain text. */
export function rememberGridNativeCopy(owner: Document, clipboard: DataTransfer, payload: GridClipboardWrite): void {
  if (!payload.displayed && !owner.defaultView?.navigator.clipboard?.read) return;
  clipboard.setData("text/html", markGridNativeClipboard(owner, payload));
}

/** @param event - Browser clipboard event. @param editing - Whether the native cell draft is visible.
 * @returns Whether a text field should retain its native clipboard behavior. */
export function usesGridInputClipboard(event: ClipboardEvent, editing: boolean): boolean {
  return event.composedPath().some(item => item instanceof HTMLElement &&
    (editing && item.isContentEditable || item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement));
}

/** @param owner - Document holding the notebook clipboard reference. @param event - Trusted or synthetic native request.
 * @param payload - Typed data alongside its plain text representation. */
export function writeGridClipboardEvent(owner: Document, event: ClipboardEvent, payload: GridClipboardWrite): void {
  const clipboard = event.clipboardData!;
  clipboard.setData("text/plain", payload.text);
  clipboard.setData(workbookGridClipboardMime, payload.data);
  if (event.isTrusted) rememberGridNativeCopy(owner, clipboard, payload);
}

/** @param owner - Document owning the workbook. @param clipboard - Live native paste data.
 * @param allowImage - Whether the selected paste mode accepts a raster.
 * @returns Clipboard data captured before the browser revokes access at the end of the gesture. */
export function readGridClipboardEvent(owner: Document, clipboard: DataTransfer, allowImage: boolean): GridClipboardContent {
  const text = clipboard.getData("text/plain"), typed = clipboard.getData(workbookGridClipboardMime);
  const html = typed ? "" : clipboard.getData("text/html");
  const data = typed || readGridNativeCopy(owner, html, text);
  const image = allowImage && clipboard.files.length && preferGridClipboardImage(data, text, html)
    ? Array.from(clipboard.files).find(file => isGridClipboardImage(file.type)) : undefined;
  return { data, text, html, ...(image && { image }) };
}

/** @param owner - Originating clipboard document. @param payload - The exact typed selection.
 * @returns A normal HTML fragment carrying the identity of this transfer. */
export function markGridNativeClipboard(owner: Document, payload: GridClipboardWrite): string {
  const id = uuid();
  // Keep the typed data local. Retain only two strings, without pinning the temporary matrix in memory.
  nativeCopies.set(owner, { id, text: payload.text, data: payload.data });
  const table = payload.displayed && writeClipboardTable(payload.displayed, id);
  if (table) return table;
  const fragment = owner.createElement("span");
  fragment.setAttribute("data-quirekit-copy", id);
  fragment.style.whiteSpace = "pre-wrap";
  fragment.textContent = payload.text;
  return fragment.outerHTML;
}

/** @param owner - Clipboard authority's document. @param html - HTML returned by the same transfer. @param text - Its plain text.
 * @returns The typed payload if both representations identify the last native workbook copy. */
export function readGridNativeCopy(owner: Document, html: string, text: string): string {
  const previous = nativeCopies.get(owner);
  return previous && html.length <= gridClipboardLimit && text.replaceAll("\r\n", "\n") === previous.text.replaceAll("\r\n", "\n")
    && html.includes('data-quirekit-copy="' + previous.id + '"') ? previous.data : "";
}
