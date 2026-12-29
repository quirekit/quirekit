import { joinWhiteboardPages, whiteboardPages, type WhiteboardPage, type WhiteboardScene } from "@quirekit/whiteboard";
import type { Page, PageState } from "../pages/types";
import { scopedScene } from "../model/subset";
import type { Scene } from "../model/types";

/** @param page - One immutable page of the private document.
 * @returns The visible objects, their files and the current workshop, without tombstones or unused attachments.
 */
function sharedPage(page: WhiteboardPage): Page {
  const source = page.scene as Scene;
  const visible = scopedScene(source);
  const scene: Scene = source.quirekitWorkshop ? { ...visible, quirekitWorkshop: source.quirekitWorkshop } : visible;
  return { ...page, scene };
}

/** @param scene - Explicitly shared book.
 * @returns The baseline for a fresh invitation, scoped before encryption.
 */
export function sharedBook(scene: WhiteboardScene): WhiteboardScene {
  return joinWhiteboardPages(whiteboardPages(scene).map(sharedPage));
}

/** @returns A per-room projection for both sides of a delta. Unchanged pages keep their identities. */
export function sharedStates() {
  const pages = new WeakMap<Page, Page>();
  /** @param state - Local revision, including history on undo.
   * @returns Exactly the same scope as the invitation, so a later join or edit cannot reveal prior deletions.
   */
  return (state: PageState): PageState => ({
    active: state.active,
    pages: state.pages.map((page) => {
      let shared = pages.get(page);
      if (!shared) {
        shared = sharedPage(page);
        pages.set(page, shared);
      }
      return shared;
    })
  });
}
