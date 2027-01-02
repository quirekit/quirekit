import type { WhiteboardPage, WhiteboardScene } from "./types";
import { WhiteboardError } from "./error";

export const whiteboardPageLimit = 100;

/** @param scene - Previously validated, portable board. @returns Independent pages in document order, without duplicating the cover. */
export function whiteboardPages(scene: WhiteboardScene): readonly WhiteboardPage[] {
  const { quirekitPages, ...cover } = scene;
  if (!quirekitPages) return [{ id: "cover", title: "", scene }];
  const { first, rest } = quirekitPages;
  return [{ id: first.id, title: first.title, scene: cover }, ...rest];
}

/** @param pages - Nonempty collection of independent scenes.
 * @param keepIdentity - Preserve the enclosing book for a single untitled page with an external source.
 * @returns Portable source with a single canonical copy of the cover.
 */
export function joinWhiteboardPages(pages: readonly WhiteboardPage[], keepIdentity = false): WhiteboardScene {
  const first = pages[0];
  if (!first || pages.length > whiteboardPageLimit || pages.some(page => page.scene.quirekitPages))
    throw new WhiteboardError("pages", "白板页集无效");
  if (!keepIdentity && pages.length === 1 && !first.title) return first.scene;
  return { ...first.scene, quirekitPages: { version: 1, first: { id: first.id, title: first.title }, rest: pages.slice(1) } };
}

/** @param scene - Serialized document source. @returns A file extension that identifies content an older editor must not overwrite. */
export function whiteboardExtension(scene: WhiteboardScene): string {
  return scene.quirekitPages ? ".qboard" : ".excalidraw";
}
