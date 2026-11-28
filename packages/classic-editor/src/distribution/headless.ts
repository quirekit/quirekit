import "../plugin/augmentation";

export { defineClassicEditorPlugin } from "../plugin/define";
export {
  buildClassicEditorFixedLayoutFrame,
  ClassicEditorFixedLayoutFrameError,
  createClassicEditorParagraphPaginationReader,
  createClassicEditorParagraphFormattingReader,
  defaultClassicEditorFixedLayoutPageGeometry,
  resolveClassicEditorFixedLayoutGeometry,
  readClassicEditorStylesheetFontFaces,
  tryCreateClassicEditorDetachedCanvasTextMeasurer
} from "../export-support";
export {
  classicEditorDocumentServiceReportEvent
} from "../service/events";
export { resolveClassicDocumentOutlineLevel } from "../preset/builtin/outline/model";
export type {
  ClassicEditorDocumentServiceDiagnostic,
  ClassicEditorDocumentServiceImpact,
  ClassicEditorDocumentServiceReportDetail,
  ClassicEditorDocumentServiceWarning
} from "../service/events";
export type {
  BuildClassicEditorFixedLayoutFrameOptions,
  ClassicEditorFixedLayoutFrame,
  ClassicEditorFixedLayoutFrameErrorCode,
  ClassicEditorFixedLayoutFramePage,
  ClassicEditorFixedLayoutGeometry,
  ClassicEditorParagraphFormatting,
  ClassicEditorStylesheetFontFace,
  ClassicStylesheetFontFetch,
  ClassicStylesheetFontOwner,
  ClassicStylesheetRule
} from "../export-support";
export type {
  ClassicEditorPlugin,
  ClassicEditorMountedRenderable,
  ClassicEditorRenderContext,
  ClassicEditorServiceContext,
  ClassicEditorImportContext,
  ClassicEditorImportOptions
} from "../types";
