import { readWhiteboardDocument, WhiteboardError, type WhiteboardEditRequest } from "@quirekit/whiteboard";

/** Maximum title size accepted by the board reader and both native name fields. */
export const whiteboardNameLimit = 200;

/**
 * Rename only the captured board. The caller closes and releases its target after a successful result.
 * @param request - Original board and the source host's atomic commit callback.
 * @param value - Name entered in the form.
 */
export async function renameWhiteboard(request: WhiteboardEditRequest, value: string): Promise<void> {
  const title = value.trim(), {document} = request;
  if (!title || title.length > whiteboardNameLimit) throw new WhiteboardError("nameInvalid","Invalid name");
  if (title === document.title) return;
  const next = readWhiteboardDocument({...document,title,revision:document.revision+1});
  const result = await request.commit(next);
  if (result !== "saved") throw new WhiteboardError(result === "readonly" ? "nameReadonly" : "nameConflict",result);
}
