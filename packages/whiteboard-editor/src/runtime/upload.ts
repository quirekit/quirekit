import { storeEditorGraphPreview } from "@quirekit/editor-ui/controls";
import { readWhiteboardDocument, prepareWhiteboardSave, WhiteboardError, type WhiteboardDocument, type WhiteboardEditRequest } from "@quirekit/whiteboard";
import type { WhiteboardPreviewUpload, WhiteboardPreviewSession } from "../types";

/**
 * Moves an inline preview to host storage before the synchronous commit. A failed upload keeps the
 * inline preview so the edit is never lost; cancellation still rejects.
 * @param embed - Prepared revision whose preview is inline.
 * @param upload - Host storage; omitted keeps the inline form.
 * @param signal - Dialog lifetime.
 * @returns The revision with a linked preview, or the original when nothing was uploaded.
 */
export async function storeWhiteboardPreview(embed: WhiteboardDocument, upload: WhiteboardPreviewUpload | undefined, signal: AbortSignal): Promise<WhiteboardDocument> {
  return storeEditorGraphPreview(embed,upload,signal,readWhiteboardDocument);
}

/**
 * @param editor - The active board and its checkpoint owner.
 * @param request - Original revision and host commit boundary.
 * @param upload - Optional host preview storage.
 * @param signal - Dialog lifetime, including a host-initiated unmount.
 * @returns Acceptance after checkpoint release. Rejections keep the editable scene intact.
 */
export async function commitWhiteboardEdit(editor: WhiteboardPreviewSession, request: WhiteboardEditRequest,
  upload: WhiteboardPreviewUpload | undefined, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const snapshot = await editor.snapshot();
  signal.throwIfAborted();
  const revision = prepareWhiteboardSave(request.document,snapshot.scene,snapshot.preview);
  const next = await storeWhiteboardPreview(revision,upload,signal);
  signal.throwIfAborted();
  const result = await request.commit(next);
  signal.throwIfAborted();
  if (result !== "saved") throw new WhiteboardError(result,result);
  await editor.clearDraft();
}
