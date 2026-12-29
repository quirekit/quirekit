import type { WhiteboardScene, WhiteboardSceneRenderer } from "@quirekit/whiteboard";
import { scopedScene } from "../board/model/subset";
import type { Scene } from "../board/model/types";

/**
 * @param render - Static scene renderer, independent of the live viewport.
 * @param source - Page owned by this request.
 * @param signal - Tool lifetime.
 * @param ids - Native selection from capture, omitted for an unselected page.
 * @returns PNG bytes of the same object scope as the request.
 */
export async function renderPicture(
  render: WhiteboardSceneRenderer,
  source: WhiteboardScene,
  signal: AbortSignal,
  ids?: readonly string[]
): Promise<Uint8Array> {
  signal.throwIfAborted();
  const scene = source as Scene;
  const selected = ids && new Set(ids);
  const elements = selected && scene.elements.filter(item => !item.isDeleted && selected.has(item.id));
  if (selected && elements?.length !== selected.size) throw new Error("The selected objects have changed");
  // Isolate the ink before measuring it. Cropping a full-page raster could reveal unselected objects behind it.
  const scope = scopedScene(scene, elements);
  const { preview } = await render({
    ...scope,
    elements: scope.elements.map(item => (item.type === "embeddable" ? { ...item, link: null } : item))
  });
  signal.throwIfAborted();
  return Uint8Array.from(atob(preview.dataUrl.split(",")[1]!), char => char.charCodeAt(0));
}
