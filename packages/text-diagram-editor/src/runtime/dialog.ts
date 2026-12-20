import { mountQuireDialogTask } from "@quirekit/ui";
import type { TextDiagramDialogHandle, TextDiagramDialogOptions } from "../types";
import { v4 as uuidv4 } from "uuid";

/** @param options - One independently scoped authoring request. @returns Idempotent cancellation handle. */
export function openTextDiagramDialog(options: TextDiagramDialogOptions): TextDiagramDialogHandle {
  return mountQuireDialogTask({
    ownerDocument: options.ownerDocument, signal: options.signal,
    release: () => options.request.release()
  }, async close => {
    const [{ createApp }, { default: TextDiagramDialog }] = await Promise.all([import("vue"), import("../vue/dialog.vue")]);
    const app = createApp(TextDiagramDialog, { request: options.request, locale: options.locale, theme: options.theme, ownerDocument: options.ownerDocument, onClose: close });
    app.config.idPrefix = `text-diagram-${uuidv4()}`;
    return app;
  });
}
