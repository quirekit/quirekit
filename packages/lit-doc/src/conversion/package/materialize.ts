import { strToU8, zipSync, type Zippable } from 'fflate'
import type { DocxCompiledPackagePlan } from '@quirekit/lit-docx-contract'
import { declareUsedStandardNamespaces } from './namespaces'
import {
  appendRelationship,
  contentTypesDocument,
  ensureContentTypeDefault,
  ensureContentTypeOverride,
  isBookmarkRelationshipTarget,
  relationshipPartPath,
  relativeRelationshipTarget,
} from './opc'
import {
  assertEntryAvailable,
  assertMaterializablePartName,
  assertPartEntryMaterializable,
  extensionOf,
  normalizeZipPath,
  serializePart,
} from './parts'
import { materializeEmptyRelationshipParts, materializePreservedRelationshipPart } from './relationships'

/** Local 1980-01-01 00:00:00 ensures fflate writes the exact DOS epoch timestamp in every timezone. */
const deterministicZipDate = new Date(1980, 0, 1, 0, 0, 0)

/**
 * Materializes a resolved package plan into a deterministic, browser-safe `.docx` ZIP archive.
 *
 * @param plan - Complete allocated package plan produced by `resolveDocxPackageSourcePlan`.
 * @returns Newly packed `.docx` bytes backed by an exact-length `ArrayBuffer`.
 */
export async function materializeNewDocxPackagePlan(plan: DocxCompiledPackagePlan): Promise<Uint8Array> {
  const entries = new Map<string, string | Uint8Array>()
  const resourceTargets = new Map<string, string>()
  let contentTypes = contentTypesDocument()

  // Materialize binary resources first so relationship entries can resolve symbolic resource keys.
  for (const resource of plan.resources) {
    if (resource.plan.data === undefined) continue
    const target = resource.partName
    assertEntryAvailable(entries, target, 'resource')
    entries.set(normalizeZipPath(target), resource.plan.data)
    resourceTargets.set(resource.plan.key, target)
    if (resource.plan.mediaType !== undefined) {
      const extension = extensionOf(target)
      contentTypes = extension === 'bin'
        ? ensureContentTypeOverride(contentTypes, target, resource.plan.mediaType)
        : ensureContentTypeDefault(contentTypes, extension, resource.plan.mediaType)
    }
  }

  for (const part of plan.parts) {
    assertMaterializablePartName(part.name)
    assertPartEntryMaterializable(entries, part)
    entries.set(normalizeZipPath(part.name), serializePart(part, plan))
    contentTypes = ensureContentTypeOverride(contentTypes, part.name, part.contentType)
  }

  materializeEmptyRelationshipParts(entries, plan)
  for (const relationship of plan.relationships) {
    const relationshipPlan = relationship.plan
    if (relationshipPlan.preservedSourceXml !== undefined) {
      materializePreservedRelationshipPart(entries, relationshipPlan.sourcePart, relationship.id, relationshipPlan.preservedSourceXml)
      continue
    }
    const resolvedResource = resourceTargets.get(relationshipPlan.target)
    const bookmark = relationshipPlan.sourcePart !== '/'
      && isBookmarkRelationshipTarget(relationshipPlan.relationshipType, relationshipPlan.target)
    const absoluteTarget = resolvedResource
      ?? (relationshipPlan.target.startsWith('/') ? relationshipPlan.target : undefined)
    if (!bookmark && relationshipPlan.targetMode === 'internal' && absoluteTarget === undefined) {
      throw new TypeError(`DOCX relationship "${relationshipPlan.key}" targets an unmaterialized resource "${relationshipPlan.target}".`)
    }
    const target = bookmark || relationshipPlan.targetMode === 'external'
      ? relationshipPlan.target
      : relativeRelationshipTarget(relationshipPlan.sourcePart, absoluteTarget!)
    const relsPath = relationshipPartPath(relationshipPlan.sourcePart)
    const existing = entries.get(relsPath)
    const current = typeof existing === 'string' ? existing : undefined
    entries.set(relsPath, appendRelationship(current, {
      id: relationship.id,
      type: relationshipPlan.relationshipType,
      target,
      external: relationshipPlan.targetMode === 'external',
    }))
  }

  entries.set('[Content_Types].xml', contentTypes)
  declareUsedStandardNamespaces(entries)

  const archive: Zippable = {}
  for (const [path, content] of entries) {
    archive[path] = [typeof content === 'string' ? strToU8(content) : content, { level: 6, mtime: deterministicZipDate }]
  }
  const output = zipSync(archive)
  return output.byteOffset === 0 && output.byteLength === output.buffer.byteLength
    ? output
    : output.slice()
}
