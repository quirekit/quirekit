import type { QuireEditor } from "@quirekit/core";
import { classicMountFontPreloadTimeoutMs, startClassicDocumentFontPreload } from "./preload";

/**
 * Measure the initial document once the registered faces for its scripts are available.
 * @param editor - Mounted document, possibly replaced while faces are loading.
 * @param fonts - Font set belonging to the document host.
 * @param current - Whether this adapter still owns the view.
 * @param ready - Refresh shell projections deferred until the first layout.
 */
export function releaseClassicInitialRender(editor: QuireEditor, fonts: FontFaceSet | undefined,
  current: () => boolean, ready?: () => void): void {
  const view = editor.view;
  let preload: Promise<void> | undefined;
  try {
    preload = startClassicDocumentFontPreload(editor.state.doc, fonts, classicMountFontPreloadTimeoutMs);
  } catch {
    // The editor must remain usable when the browser rejects a font request.
    preload = undefined;
  }
  if (preload === undefined) {
    view.releaseInitialRender?.();
    return;
  }
  void preload.then(() => {
    if (!current() || editor.isDestroyed || editor.view !== view) return;
    // Remember loaded faces so the browser's loadingdone event cannot trigger a duplicate layout.
    view.refreshFontMetrics?.({ onlyIfFontSetChanged: true, relayout: false });
    view.releaseInitialRender?.();
    ready?.();
  });
}
