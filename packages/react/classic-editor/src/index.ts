export { defineClassicSessionPlugin, defineClassicSessionPlugin as defineClassicEditorPlugin } from "@quirekit/classic-editor/shared";
export type { ClassicSessionPlugin, ClassicSessionPlugin as ClassicEditorPlugin, ClassicSessionContext } from "@quirekit/classic-editor/shared";
export { ClassicEditor, ClassicEditorWorkspace, classicTextExtensions } from "./editor";
export type * from "./types";
export type { ClassicEditorMediaServices } from "@quirekit/classic-editor/media";
export type { QuireMediaAssetKind, QuireMediaAssetRegistrar, QuireMediaAssetResolver, QuireMediaAssetSink } from "@quirekit/media";
export { QuireCommandList as ClassicEditorCommandMenu } from "@quirekit/ui-react";
export { EditorUIAnchoredOverlay as ClassicEditorAnchoredOverlay, EditorUIAnchoredOverlay as ClassicEditorCommandPopover,
  EditorTaskDialog as ClassicEditorTaskDialog, EditorWorkspaceDialog as ClassicEditorWorkspaceDialog,
  EditorPopupMenu as ClassicEditorPopupMenu, EditorConfirmDialog as ClassicEditorConfirmDialog } from "@quirekit/editor-ui-react";
export { QuireMenuItem as ClassicEditorPopupMenuItem } from "@quirekit/ui-react";
export { ClassicEditorImageGallery } from "./gallery";
export { ClassicEditorObjectMenuSurface, ClassicEditorObjectColorSurface, ClassicEditorSvgIcon } from "./object/surfaces";
export type * from "./object/types";
export { ClassicTextSettingsPanel } from "./text";
export { EditorFontHub as ClassicEditorFontHub } from "@quirekit/editor-ui-react";
export { ClassicFontField } from "./ribbon/format";
export { ClassicEditorPopupCard } from "./popup-card";
export type { ClassicBlockDestination, ClassicBlockChoice, ClassicBlockMenu } from "./blocks/types";
