import { readBlockEditorLocale } from "../localization/runtime";
import "@quirekit/data-view-editor/styles.css";
import { readBlockTheme } from "../ui/theme";
import { openDataViewDialog } from "@quirekit/data-view-editor";
import type { DataViewOptions } from "@quirekit/extension-data-view";


/**
 * Opens the shared workspace with the owning editor's theme.
 * @param request - Source-bound editing request and commit bridge.
 * @param editor - Mounted editor that owns the draft.
 * @returns Idempotent workspace cancellation handle.
 */
export const openBlockDataView: NonNullable<DataViewOptions["open"]> = (request, editor) => openDataViewDialog({
  request,
  locale: readBlockEditorLocale(editor),
  ownerDocument: editor.view.dom.ownerDocument,
  theme: readBlockTheme(editor.view.dom)
});
