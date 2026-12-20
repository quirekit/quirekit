import { mountQuireDialogTask } from "@quirekit/ui";
import { v4 as uuidv4 } from "uuid";
import type { DataViewDialogHandle, DataViewDialogOptions } from "../types";

/** Lazily mounts a task and owns every resource it allocates.
 * @param options - Conditional edit request and host lifetime.
 * @returns Idempotent cancellation handle.
 */
export function openDataViewDialog(options: DataViewDialogOptions): DataViewDialogHandle {
  const focus = options.ownerDocument.activeElement;
  return mountQuireDialogTask({
    ownerDocument: options.ownerDocument, signal: options.signal,
    release: () => {
      options.request.release();
      if (focus instanceof HTMLElement && focus.isConnected) focus.focus();
    }
  }, async close => {
    const [vue, component] = await Promise.all([import("vue"), import("../vue/dialog.vue")]);
    const app = vue.createApp(component.default, {...options, onClose: close});
    app.config.idPrefix = `data-view-${uuidv4()}`;
    return app;
  });
}
