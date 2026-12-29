import { mountQuireDialogTask } from "@quirekit/ui";
import type { Component } from "vue";
import type { WhiteboardDialogHandle, WhiteboardDialogOptions } from "../types";
import { v4 as uuidv4 } from "uuid";

/** @param options - One independently scoped authoring request. @returns Idempotent cancellation handle. */
export function openWhiteboardDialog(options: WhiteboardDialogOptions): WhiteboardDialogHandle {
  return mountQuireDialogTask({
    ownerDocument: options.ownerDocument, signal: options.signal,
    release: () => options.request.release()
  }, async close => {
    const [{ createApp, h }, { QuireLocaleProvider }, { default: WhiteboardDialog }] = await Promise.all([import("vue"), import("@quirekit/ui/vue"), options.mode === "rename" ? import("../vue/rename.vue") : import("../vue/dialog.vue")]);
    const app = createApp({ render: () => h(QuireLocaleProvider as Component, { locale: options.locale ?? "zh-CN" }, { default: () => h(WhiteboardDialog, { request: options.request, theme: options.theme, ...(options.mode === "rename" ? {} : { extensions:options.extensions, embedOrigins: options.embedOrigins, fileSource: options.fileSource, drafts: options.drafts, uploadPreview: options.uploadPreview }), onClose: close }) }) });
    app.config.idPrefix = `whiteboard-${uuidv4()}`;
    return app;
  });
}
