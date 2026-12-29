import { MsfeDataView, openMsfeDataView } from "@quirekit/msfe-data-view";
import { MsfeFlowchart, openMsfeFlowchart } from "@quirekit/msfe-flowchart";
import { MsfeMindMap, openMsfeMindMap } from "@quirekit/msfe-mind-map";
import { MsfeWhiteboard, openMsfeWhiteboard } from "@quirekit/msfe-whiteboard";
import { renderMindMapPicture } from "@quirekit/mind-editor/controls";
import { renderFlowchartPicture } from "@quirekit/flow-editor/controls";
import type { AnyExtension, MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import type { MdEditorExtensionOptions, MdImageSource } from "../types";
import { mdDialogTheme } from "../vue/dialog-theme";
import type { MdGraphicAdapters } from "./types";

/** @param host - Native task presenters. @param resolve - Optional host preview resolver.
 * @param extensions - Whiteboard plug-ins for dialogs created through any insertion or editing path.
 * @returns Shared graph features, including the rendering of sources without stored previews. */
export function mdGraphicExtensions(host: MdGraphicAdapters, resolve?: MdImageSource,
  extensions?: MdEditorExtensionOptions["whiteboardExtensions"]): readonly AnyExtension[] {
  const source = resolve ? { resolve } : {};
  return [
    MsfeDataView.configure({ open: host.dataView, render: host.render }),
    MsfeMindMap.configure({ open: host.mindMap, ...source, render: (document, editor) =>
      renderMindMapPicture(document, { theme: mdDialogTheme(editor), signal: editor.scope.signal }) }),
    MsfeFlowchart.configure({ open: host.flowchart, ...source, render: (document, editor) =>
      renderFlowchartPicture(document, { ownerDocument: editor.element.ownerDocument, theme: mdDialogTheme(editor), signal: editor.scope.signal }) }),
    MsfeWhiteboard.extend({
      /** @returns Instance-local configuration, excluded from the Markdown source. */
      addStorage() { return { extensions }; }
    }).configure({ open: host.whiteboard, rename: host.rename, ...source }),
  ];
}

/** @param editor - Owning source session. @returns Its drawing preset or the editor defaults. */
export function mdWhiteboardExtensions(editor: MsfeEditor): MdEditorExtensionOptions["whiteboardExtensions"] {
  return (editor.storage.whiteboard as { extensions?: MdEditorExtensionOptions["whiteboardExtensions"] } | undefined)?.extensions;
}

/** @param editor - Source owner. @param value - Toolbar or insertion intent.
 * @param target - Captured insertion boundary. @param host - Native editor mounts. */
export function openMdGraphic(editor: MsfeEditor, value: string, target: MsfeTarget | undefined, host: MdGraphicAdapters): void {
  const selection = target?.selection.main ?? editor.state.selection.main;
  if (value === "dataView") openMsfeDataView(editor, host.dataView, selection);
  else if (value === "flowchart") openMsfeFlowchart(editor, host.flowchart, selection);
  else if (value === "mindMap") openMsfeMindMap(editor, host.mindMap, selection);
  else if (value === "whiteboard") openMsfeWhiteboard(editor, host.whiteboard, selection);
}

export { bindMindMapRecovery, mindMapRecoveryFor } from "@quirekit/mind-editor/controls";
