import { readBlockTheme } from "../ui/theme";
import { openWhiteboardDialog, createWhiteboardSceneRenderer, whiteboardDraftsFor, readWhiteboardLocale } from "@quirekit/whiteboard-editor";
export { mountWhiteboardActions } from "@quirekit/whiteboard-editor";
import type { WhiteboardOptions } from "@quirekit/extension-whiteboard";


import type { BlockEditorPresetOptions } from "../preset/types";

/** @param extensions - Per-document drawing preset. @returns Dialog and matching preview renderer. */
export function blockWhiteboardHost(extensions: BlockEditorPresetOptions["whiteboardExtensions"]): Partial<WhiteboardOptions> {
  return {
    open: (request, editor) => openWhiteboardDialog({
      request, ...(extensions && { extensions }), drafts: whiteboardDraftsFor(editor, request),
      ownerDocument: editor.view.dom.ownerDocument, locale: readWhiteboardLocale(editor.view.dom), theme: readBlockTheme(editor.view.dom)
    }),
    renderScene: (scene, editor) => createWhiteboardSceneRenderer(editor.view.dom.ownerDocument, extensions)(scene)
  };
}

/** @param request - Captured source and atomic commit. @param editor - Host palette and document owner. @returns Disposable title task. */
export const renameBlockWhiteboard: NonNullable<WhiteboardOptions["open"]> = (request, editor) => {
  return openWhiteboardDialog({ request, ownerDocument: editor.view.dom.ownerDocument, locale: readWhiteboardLocale(editor.view.dom), theme: readBlockTheme(editor.view.dom), mode: "rename" });
};
