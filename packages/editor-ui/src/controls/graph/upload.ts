import type { EditorPreviewEnvelope, EditorPreviewUpload } from "./types";

/**
 * @param embed - Prepared diagram or board with an optional inline PNG.
 * @param upload - Host storage, when available.
 * @param signal - Ownership of this edit.
 * @param validate - Product validator for the linked-preview envelope.
 * @returns A validated revision or the untouched inline preview if host storage is unavailable.
 */
export async function storeEditorGraphPreview<Source extends EditorPreviewEnvelope>(
  embed: Source, upload: EditorPreviewUpload | undefined, signal: AbortSignal, validate: (value: unknown) => Source
): Promise<Source> {
  signal.throwIfAborted();
  const preview = embed.preview;
  if (!upload || !preview?.dataUrl) return embed;
  let url: string;
  try {
    const binary = atob(preview.dataUrl.slice(preview.dataUrl.indexOf(",") + 1));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    url = await upload(new Blob([bytes], {type:"image/png"}), {signal,name:embed.title});
  } catch (error) {
    if (signal.aborted) throw error;
    return embed;
  }
  signal.throwIfAborted();
  return validate({...embed,version:2,preview:{url,width:preview.width,height:preview.height}});
}
