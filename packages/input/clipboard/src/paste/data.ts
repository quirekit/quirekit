import type { QuireEditor } from "@quirekit/core";
import { Slice } from "@quirekit/pm";
import { pasteQuireClipboardSlice, pasteQuireClipboardText, runQuireClipboardPasteHandlers } from "../paste";
import { readQuireClipboardPasteData } from "../read";
import type { QuireClipboardEventPasteOptions } from "../types";

/**
 * Reads the richest available browser clipboard format and runs its paste pipeline.
 * @param editor - Paste destination and schema owner.
 * @param event - Browser event or a compatible clipboard adapter.
 * @param options - Text fallback and placement policy.
 * @returns Whether the paste pipeline consumed the event.
 */
export function pasteQuireClipboardData(
  editor: QuireEditor, event: ClipboardEvent, options: QuireClipboardEventPasteOptions = {}
): boolean {
  if (!editor.isEditable) return false;
  const data = event.clipboardData;
  const rich = data && readQuireClipboardPasteData({ editor, clipboardData: data });
  if (rich) return pasteQuireClipboardSlice(editor, rich.slice, event, editor.view, {
    html: rich.html, transformSlice: true, requireResourcePlacement: options.requireResourcePlacement
  });
  if (options.requireResourcePlacement) return false;
  const text = data?.getData("text/plain") || options.inputValue || "";
  return text.length > 0 ? pasteQuireClipboardText(editor, text, event)
    : runQuireClipboardPasteHandlers(editor, Slice.empty, event);
}
