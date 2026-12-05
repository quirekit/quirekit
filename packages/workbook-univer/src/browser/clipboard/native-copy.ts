import { v4 as uuid } from "uuid";
import { gridClipboardLimit } from "./payload";

/** Typed workbook payload for trusted native events. */
export const workbookGridClipboardMime = "application/x-quirekit-workbook";

/** Latest trusted native workbook copy in a document, at most the size of one clipboard transfer. */
const nativeCopies = new WeakMap<Document, { readonly id: string; readonly data: string; readonly text: string }>();

/** @param owner - Clipboard event owner. @param clipboard - Synchronous browser clipboard transfer.
 * @param payload - Already captured typed selection and its plain text. */
export function rememberGridNativeCopy(owner: Document, clipboard: DataTransfer, payload: { readonly text: string; readonly data: string }): void {
  if (!owner.defaultView?.navigator.clipboard?.read) return;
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
export function writeGridClipboardEvent(owner: Document, event: ClipboardEvent, payload: { data: string; text: string }): void {
  const clipboard = event.clipboardData!;
  clipboard.setData("text/plain", payload.text);
  clipboard.setData(workbookGridClipboardMime, payload.data);
  if (event.isTrusted) rememberGridNativeCopy(owner, clipboard, payload);
}

/** @param owner - Originating clipboard document. @param payload - The exact typed selection.
 * @returns A normal HTML fragment carrying the identity of this transfer. */
export function markGridNativeClipboard(owner: Document, payload: { readonly text: string; readonly data: string }): string {
  const id = uuid();
  const fragment = owner.createElement("span");
  fragment.setAttribute("data-quirekit-copy", id);
  fragment.style.whiteSpace = "pre-wrap";
  fragment.textContent = payload.text;
  // Chromium exposes standard HTML to asynchronous clipboard reads. Keep workbook metadata in this document and prove the exact copy with its marker.
  nativeCopies.set(owner, { id, ...payload });
  return fragment.outerHTML;
}

/** @param owner - Clipboard authority's document. @param html - HTML returned by the same transfer. @param text - Its plain text.
 * @returns The typed payload if both representations identify the last native workbook copy. */
export function readGridNativeCopy(owner: Document, html: string, text: string): string {
  const previous = nativeCopies.get(owner);
  return previous && html.length <= gridClipboardLimit && text.replaceAll("\r\n", "\n") === previous.text.replaceAll("\r\n", "\n")
    && html.includes('data-quirekit-copy="' + previous.id + '"') ? previous.data : "";
}

/** @param owner - Current clipboard document. @param item - One asynchronous browser clipboard item.
 * @param text - Plain text from the same item. @returns Typed data retained from the corresponding native copy, when available. */
export async function readGridNativeClipboardItem(owner: Document, item: ClipboardItem, text: string): Promise<string> {
  if (!nativeCopies.has(owner) || !item.types.includes("text/html")) return "";
  const html = await item.getType("text/html");
  return html.size <= gridClipboardLimit ? readGridNativeCopy(owner, await html.text(), text) : "";
}
