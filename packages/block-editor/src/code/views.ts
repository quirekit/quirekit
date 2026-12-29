import { bindBlockViews } from "../ui/views/registry";
import type { Editor } from "@quirekit/core";
import { registerBlockCodeRenderer } from "./registry";
import { createBlockCodeSurface } from "./surface";
import type { BlockCodeEntry } from "./types";

/**
 * @param editor - Owner of the retained HTML node views.
 * @param publish - One portal per mounted code node, independent of the number of text edits.
 * @returns Release the renderer, permission listener and remaining surfaces.
 */
export function bindBlockCodeViews(editor: Editor, publish: (views: readonly BlockCodeEntry[]) => void): () => void {
  return bindBlockViews(editor, registerBlockCodeRenderer, createBlockCodeSurface, publish).dispose;
}
