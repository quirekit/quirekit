import { mountQuireDialogTask } from "@quirekit/ui";
import type { FlowchartDialogHandle, FlowchartDialogOptions } from "../types";
import { v4 as uuidv4 } from "uuid";

/** @param options - One independently scoped authoring request. @returns Idempotent cancellation handle. */
export function openFlowchartDialog(options: FlowchartDialogOptions): FlowchartDialogHandle {
  return mountQuireDialogTask({
    ownerDocument: options.ownerDocument, signal: options.signal,
    release: () => options.request.release()
  }, async close => {
    const [{ createApp }, { default: FlowchartDialog }] = await Promise.all([import("vue"), import("../vue/dialog.vue")]);
    const app = createApp(FlowchartDialog, { request: options.request, locale: options.locale, theme: options.theme, libraryStore: options.libraryStore, uploadPreview: options.uploadPreview, ownerDocument: options.ownerDocument, onClose: close });
    app.config.idPrefix = `flowchart-${uuidv4()}`;
    return app;
  });
}
