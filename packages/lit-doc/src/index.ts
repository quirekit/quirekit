export { inspectDoc } from './inspection'
export { inspectWordFile } from './open'
export type { WordFile } from './open'
export {
  convertDocToDocx,
  createDefaultDocxConversionRuntime,
  createDocxSourcePlan,
  defaultDocxConversionRuntime,
  DocConversionError,
} from './conversion'
export type {
  DocConversionDiagnostic,
  DocConversionLimits,
  DocConversionOptions,
  DocConversionRecovery,
  DocConversionReport,
  DocSourcePlanResult,
  DocToDocxResult,
  DocxConversionRuntime,
} from './conversion'
export type { DocShading } from './word/formatting/shading/types'
export type { DocTextboxEntry, DocTextboxBreak, DocTextboxPart, DocTextboxesSource } from './word/textboxes'
export type { DocRevisionAuthorsSource, DocRevisionActorSource, DocRevisionRun, DocRevisionsSource } from './word/revisions'
export type { DocDrawingAnchor, DocDrawingPart, DocDrawingPropertyTable, DocDrawingsSource, DocDrawingShape } from './word/drawings'
export type { OfficeArtProperty } from './word/office-art/types'
export { DocReadError } from './errors'
export type { DocFieldToken, DocFieldFlags, DocFieldEntry, DocFieldIndex, DocFieldsSource } from './word/fields'
export type { DocBookmarkColumns, DocBookmarkEntry, DocBookmarksSource } from './word/bookmarks'
export type { DocCommentBookmark, DocCommentEntry, DocCommentExtra, DocCommentsSource } from './word/comments'
export type { DocParagraphFrame, DocParagraphFrameWrap } from './word/paragraphs/formatting/frame'
export type { DocParagraphTabs, DocTabChange, DocTabStop } from './word/paragraphs/formatting/tabs'
export type { DocHeaderFooterRange, DocHeaderFooterSeparator, DocHeaderFooterSource } from './word/header-footer'
export type { DocNoteRange, DocNotesSource } from './word/notes'
export type { DocNoteSettingsSource, DocNoteDocumentSettings, DocNoteSectionSettings, DocNoteSectionRule,
  DocNoteSectionField, DocLegacyNoteRule } from './word/notes/settings/types'
export type { DocCharacterBaseFormat, DocCharacterColor, DocCharacterRun } from './word/characters/types'
export type { WordFontDefaults as DocCharacterFontIndexes } from './word/styles/types'
export type { DocInspection, DocParagraphBoundary, DocParagraphBaseFormat, DocParagraphAlignment, DocParagraphIndent, DocParagraphLineSpacing, DocReadDiagnostic, DocReadErrorCode, DocReadLimits, DocReadOptions, DocStoryKind, DocStoryRange, DocTextPiece } from './types'
export type { DocTable, DocTableRow, DocTableCell, DocTableBlock, DocTableIdentity } from './word/tables/types'
export type { DocNumberingSource, DocNumberingRecords, DocNumberingDefinition, DocNumberingLevel,
  DocNumberingInstance, DocNumberingOverride, DocParagraphNumbering } from './word/numbering/types'
export type { DocTablePosition, DocTableHorizontalPosition, DocTableVerticalPosition } from './word/tables/position'
