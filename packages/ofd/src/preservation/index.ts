export { matchesOFDSourceSignature, ofdCompactSourceSignature } from "./text/signature/digest";
export { bindOFDArchiveFonts, normalizeOFDArchiveStructure } from "./archive-normalize";
export { decryptOFDArchiveEntries } from "./archive-normalize/entry/decrypt";
export type { OFDArchiveDecryptRequest, OFDArchiveDecryptor } from "./archive-normalize/entry/types";
export { readOFDArchiveHistory } from "./archive-normalize/entry/history";
export { convertedRaster as convertOFDArchiveImage, convertOFDArchiveRasters } from "./archive-normalize/raster/convert";
export { archiveAppearanceBytes } from "./archive-normalize/raster/png";
export type { OFDArchiveRasterDecoder } from "./archive-normalize/raster/types";
export { appendOFDManagementCandidate } from "./structure/annotations/archive";
export { readOFDArchiveInventory } from "./archive-check/inventory";
export { archiveImageDimensions, rasterSignature as ofdArchiveImageFormat } from "./archive-check/raster/inspect";
export type { OFDArchiveAttachmentChange, OFDArchiveExtension, OFDArchivePaint, OFDArchiveProjection, OFDArchiveStructureBlocker, OFDArchiveStructureChange, OFDArchiveStructureResult } from "./archive-normalize";
export { openOFDSource, OFDSourceDocument, setOFDSourceApplyReuse } from "./source";
export { listOFDVersions } from "./versions/read";
export type { OFDSourceVersion, OFDVersionFile } from "./versions/types";
export type {
  OFDSetOutlinesChange,
  OFDSourceDestination,
  OFDSourceOutline,
  OFDSourceOutlineEntry
} from "./navigation/types";
export type {
  OFDStrokePath,
  OFDSourceStrokePath,
  OFDReplaceStrokesChange
} from "./structure/strokes/types";
export type {
  OFDNativePath,
  OFDNativePathStroke,
  OFDReplacePathsChange
} from "./structure/paths/types";
export type {
  OFDDocumentCustomData,
  OFDDocumentDates,
  OFDDocumentInfo,
  OFDSetDocumentInfoChange
} from "./document-info/types";
export type {
  OFDPageTemplate,
  OFDPageTemplateImage,
  OFDPageTemplateObject,
  OFDPageTemplatePath,
  OFDSetPageTemplateChange
} from "./page-template/types";
export type { OFDDocumentMediaImage, OFDSetDocumentMediaChange } from "./media/types";
export type { OFDDocumentPermissions, OFDRestrictEditingChange } from "./permissions/types";
export type { OFDSourceAttachment } from "./attachments/types";
export type { OFDSourceCustomTag, OFDAddObjectTagsChange, OFDObjectReference, OFDObjectTags, OFDObjectTagNode } from "./structure/custom-data/types";
export type {
  OFDSetObjectActionsChange,
  OFDReplaceRectanglesChange,
  OFDTextPaintOverride,
  OFDTextPaintRectangle,
  OFDTextStrokePath,
  OFDTextObjectAction,
  OFDBookmarkDestination,
  OFDBookmarkLink,
  OFDUpdateBookmarksChange
} from "./structure/types";
export type {
  OFDIdentifyObjectsChange,
  OFDInsertBlankTextChange
} from "./structure/takeover/types";
export type {
  OFDDocumentFontFile,
  OFDFontUsage,
  OFDReplaceFontFileChange
} from "./structure/font-file-types";
export type {
  OFDArchiveCheck,
  OFDArchiveCheckItem,
  OFDArchiveCheckLevel,
  OFDArchiveCheckStatus
} from "./archive-check/types";
export type {
  OFDDocumentOverview,
  OFDOverviewFont,
  OFDOverviewLayer,
  OFDOverviewPage
} from "./overview/types";
export type {
  OFDOwnedAnnotation,
  OFDOwnedAnnotationFill,
  OFDSetOwnedAnnotationsChange,
  OFDSourceAnnotation,
  OFDSourceAnnotationType,
  OFDAnnotationAppearance,
  OFDAnnotationColor,
  OFDAnnotationPath,
  OFDAnnotationText,
  OFDAnnotationTextCode,
  OFDAnnotationUpdate,
  OFDEditAnnotationsChange,
  OFDNewAnnotation
} from "./structure/annotations/types";
export { OFDSourceError } from "./error";
export type {
  OFDCopyObjectsChange,
  OFDInsertPageChange,
  OFDMoveObjectsChange,
  OFDPageArea,
  OFDRemoveObjectsChange,
  OFDRemovePageChange,
  OFDRestackObjectsChange,
  OFDSetPageAreaChange
} from "./page/types";
export { ofdContentBoxNamespace } from "./page/content-box";
export type {
  OFDBoundaryChange,
  OFDSourceObject,
  OFDSourceObjectKind,
  OFDSourceOptions,
  OFDSourcePage,
  OFDSourceSavePlan,
  OFDSourceSignatureStatus,
  OFDSourceChange,
  OFDSetBoundaryChange,
  OFDSetGeometryChange,
  OFDSetTextCodeChange,
  OFDSourceText
} from "./types";
export type {
  OFDEmbedFontChange,
  OFDInsertGridChange,
  OFDSetGridChange,
  OFDInsertImageBase,
  OFDInsertImageChange,
  OFDInsertOwnImageChange,
  OFDInsertSharedImageChange,
  OFDReplaceImageChange,
  OFDReplaceTextObjectsChange,
  OFDRemoveCustomDataChange,
  OFDSetCustomDataChange,
  OFDTextObjectReplacement
} from "./structure/types";
