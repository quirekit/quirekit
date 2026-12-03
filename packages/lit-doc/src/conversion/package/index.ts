export { imageExtension, resolveDocxPackageSourcePlan } from './identity'
export { materializeNewDocxPackagePlan } from './materialize'
export { declareMissingPrefixes, declareUsedStandardNamespaces } from './namespaces'
export {
  appendRelationship,
  contentTypesDocument,
  ensureContentTypeDefault,
  ensureContentTypeOverride,
  isBookmarkRelationshipTarget,
  relationshipPartPath,
  relativeRelationshipTarget,
} from './opc'
export { createDefaultDocxConversionRuntime, defaultDocxConversionRuntime } from './runtime'
export { escapeXml, serializeDocxXmlPlan } from './xml'
export type {
  DocxAllocatedRelationship,
  DocxAllocatedResource,
  DocxCompiledPackagePlan,
  DocxOpcRelationship,
  DocxRelationshipReferenceResolver,
} from './types'
