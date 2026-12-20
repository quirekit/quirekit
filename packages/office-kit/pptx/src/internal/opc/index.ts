// internal/opc — OPC package: ZIP, [Content_Types].xml, .rels.
// Allowed imports: internal/xml.

export type {
  CompressionLevel,
  LoadLimits,
  ZipEntry,
  ZipReadOptions,
  ZipReadResult,
} from './zip.ts';
export { readZip, shouldStore, writeZip } from './zip.ts';

export type { PartName } from './part-name.ts';
export {
  PACKAGE_ROOT,
  basename,
  dirname,
  fromZipPath,
  partName,
  partNamesEqual,
  ownerOfRels,
  relsPartNameFor,
  resolveTarget,
  toZipPath,
} from './part-name.ts';

export type { ContentTypeDefault, ContentTypeOverride, ContentTypes } from './content-types.ts';
export {
  contentTypeResolver,
  emptyContentTypes,
  lookupContentType,
  parseContentTypes,
  serializeContentTypes,
} from './content-types.ts';

export type { Relationship, Relationships, TargetMode } from './rels.ts';
export { emptyRels, nextRelId, parseRels, serializeRels } from './rels.ts';

export type { ImageFormat, ImagePixelSize } from './image-format.ts';
export {
  contentTypeForFormat,
  detectImageFormat,
  extensionForFormat,
  readImagePixelSize,
} from './image-format.ts';

export type { AudioFormat, VideoFormat } from './media-format.ts';
export {
  contentTypeForAudioFormat,
  contentTypeForVideoFormat,
  detectAudioFormat,
  detectVideoFormat,
} from './media-format.ts';
