import { mountQuireDialogTask } from "@quirekit/ui";
import type { Component } from "vue";
import type { MindMapDialogHandle, MindMapDialogOptions } from "./types";
import { v4 as uuidv4 } from "uuid";

/** @param options - One independently scoped authoring request. @returns Idempotent cancellation handle. */
export function openMindMapDialog(options: MindMapDialogOptions): MindMapDialogHandle {
  return mountQuireDialogTask({
    ownerDocument: options.ownerDocument, signal: options.signal,
    release: () => options.request.release()
  }, async close => {
    const [{ createApp, h }, { default: MindMapDialog }, { QuireLocaleProvider }] = await Promise.all([import("vue"), import("../../vue/dialog.vue"), import("@quirekit/ui/vue")]);
    const app = createApp({
      /** @returns A task-local provider, including teleported feedback and menus. */
      render: () => h(QuireLocaleProvider as Component, { locale: options.locale ?? "zh-CN" },
        { default: () => h(MindMapDialog as Component, { request: options.request, recovery: options.recovery, uploadPreview: options.uploadPreview, theme: options.theme, ownerDocument: options.ownerDocument, onClose: close }) }),
    });
    app.config.idPrefix = `mindMap-${uuidv4()}`;
    return app;
  });
}
