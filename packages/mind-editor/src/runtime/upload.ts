import { storeEditorGraphPreview } from "@quirekit/editor-ui/controls";
import { readMindMapEmbed, type MindMapEmbed } from "@quirekit/mind-map";
import type { MindMapPreviewUpload } from "./dialog/types";

/**
 * Moves an inline preview to host storage before the synchronous commit. A failed upload keeps the
 * inline preview so the edit is never lost; cancellation still rejects.
 * @param embed - Prepared revision whose preview is inline.
 * @param upload - Host storage; omitted keeps the inline form.
 * @param signal - Dialog lifetime.
 * @returns The revision with a linked preview, or the original when nothing was uploaded.
 */
export async function storeMindMapPreview(embed: MindMapEmbed, upload: MindMapPreviewUpload | undefined, signal: AbortSignal): Promise<MindMapEmbed> {
  return storeEditorGraphPreview(embed,upload,signal,readMindMapEmbed);
}
