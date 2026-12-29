import { storeEditorGraphPreview } from "@quirekit/editor-ui/controls";
import { readFlowchartEmbed, type FlowchartEmbed } from "@quirekit/flowchart";
import type { FlowchartPreviewUpload } from "../types";

/**
 * Moves an inline preview to host storage before the synchronous commit. A failed upload keeps the
 * inline preview so the edit is never lost; cancellation still rejects.
 * @param embed - Prepared revision whose preview is inline.
 * @param upload - Host storage; omitted keeps the inline form.
 * @param signal - Dialog lifetime.
 * @returns The revision with a linked preview, or the original when nothing was uploaded.
 */
export async function storeFlowchartPreview(embed: FlowchartEmbed, upload: FlowchartPreviewUpload | undefined, signal: AbortSignal): Promise<FlowchartEmbed> {
  return storeEditorGraphPreview(embed,upload,signal,readFlowchartEmbed);
}
