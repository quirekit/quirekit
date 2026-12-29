import type { Editor } from "@quirekit/core";
import { bindBlockViews } from "../ui/views/registry";
import { createRichContentSurface, registerRichContentRenderer } from "./surface";
import type { RichContentEntry } from "./types";

/** @param editor - Document session. @param publish - One membership notification per batch. @returns Release the retained portal bindings. */
export function bindRichContentViews(editor: Editor, publish: (entries: readonly RichContentEntry[]) => void): () => void {
  return bindBlockViews(editor, registerRichContentRenderer, createRichContentSurface, publish).dispose;
}
