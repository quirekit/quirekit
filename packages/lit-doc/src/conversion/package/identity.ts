import type { DocxCompiledPackagePlan, DocxPackageSourcePlan } from '@quirekit/lit-docx-contract'

const mediaExtensions: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-emf': 'emf',
  'image/x-wmf': 'wmf',
  'image/x-pict': 'pict',
  'image/tiff': 'tiff',
}

/**
 * Maps a declared media MIME type to a deterministic OPC file extension.
 *
 * @param mediaType - Optional MIME type declared on a resource plan.
 * @returns Known lowercase file extension, or `bin` for unrecognized media types.
 */
export function imageExtension(mediaType: string | undefined): string {
  return mediaExtensions[mediaType?.toLowerCase() ?? ''] ?? 'bin'
}

/**
 * Resolves a complete semantic package graph into concrete resource paths and part-local relationship ids.
 *
 * @param source - Unresolved package graph containing parts, resources, and symbolic relationships.
 * @returns Frozen compiled package plan with deterministic resource and relationship identities.
 */
export function resolveDocxPackageSourcePlan(source: DocxPackageSourcePlan): DocxCompiledPackagePlan {
  assertUniqueStrings(source.parts.map(part => part.name), 'DOCX package part')
  assertUniqueStrings(source.resources.map(plan => plan.key), 'DOCX resource key')
  assertUniqueStrings(source.relationships.map(plan => plan.key), 'DOCX relationship key')

  // Reserve concrete part paths first so generated resource paths cannot collide with explicit parts.
  const usedPartNames = new Set(source.parts.map(part => part.name))
  let nextResource = 1
  const resources = source.resources.map(plan => {
    let id = `resource${nextResource}`
    let partName = resourcePartName(id, plan.kind, plan.mediaType)
    while (usedPartNames.has(partName)) {
      nextResource += 1
      id = `resource${nextResource}`
      partName = resourcePartName(id, plan.kind, plan.mediaType)
    }
    usedPartNames.add(partName)
    nextResource += 1
    return Object.freeze({ id, partName, plan })
  })

  // Reserve explicit fixed relationship ids per source part before allocating generated rId values.
  const usedRelationshipIds = new Map<string, Set<string>>()
  for (const plan of source.relationships) {
    if (plan.fixedId === undefined) continue
    const used = usedRelationshipIds.get(plan.sourcePart) ?? new Set<string>()
    if (used.has(plan.fixedId)) {
      throw new TypeError(`DOCX relationship "${plan.fixedId}" is already owned by "${plan.sourcePart}".`)
    }
    used.add(plan.fixedId)
    usedRelationshipIds.set(plan.sourcePart, used)
  }

  const nextRelationshipId = new Map<string, number>()
  const relationships = source.relationships.map(plan => {
    if (plan.fixedId !== undefined) return Object.freeze({ id: plan.fixedId, plan })
    const used = usedRelationshipIds.get(plan.sourcePart) ?? new Set<string>()
    let next = nextRelationshipId.get(plan.sourcePart) ?? 1
    while (used.has(`rId${next}`)) next += 1
    const id = `rId${next}`
    used.add(id)
    usedRelationshipIds.set(plan.sourcePart, used)
    nextRelationshipId.set(plan.sourcePart, next + 1)
    return Object.freeze({ id, plan })
  })

  return Object.freeze({
    resources: Object.freeze(resources),
    relationships: Object.freeze(relationships),
    parts: Object.freeze([...source.parts]),
  })
}

/**
 * Computes the absolute OPC part path for one allocated resource.
 *
 * @param id - Allocated resource identifier such as `resource1`.
 * @param kind - Semantic resource family (`image` routes under `media`, others under `embeddings`).
 * @param mediaType - Optional MIME type used to choose the extension.
 * @returns Absolute OPC part name.
 */
function resourcePartName(id: string, kind: string, mediaType: string | undefined): string {
  const folder = kind === 'image' ? 'media' : 'embeddings'
  return `/word/${folder}/${id}.${imageExtension(mediaType)}`
}

/**
 * Ensures all identifiers within a single identity family are unique.
 *
 * @param values - Candidate identifiers in declaration order.
 * @param label - Human-readable family name used in error messages.
 */
function assertUniqueStrings(values: readonly string[], label: string): void {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value)) throw new TypeError(`${label} "${value}" is already owned.`)
    seen.add(value)
  }
}
