import type { DocxCompiledPackagePlan, DocxPackagePartPlan } from '@quirekit/lit-docx-contract'
import { escapeXml, serializeDocxXmlPlan } from './xml'

/**
 * Strips leading slashes from an OPC part name to produce a ZIP entry path.
 *
 * @param partName - Absolute OPC part name.
 * @returns ZIP-relative path.
 */
export function normalizeZipPath(partName: string): string {
  return partName.replace(/^\/+/u, '')
}

/**
 * Rejects duplicate archive entry creation.
 *
 * @param entries - Existing archive entries.
 * @param partName - Candidate OPC part name.
 * @param label - Human-readable entry category.
 */
export function assertEntryAvailable(
  entries: Map<string, string | Uint8Array>,
  partName: string,
  label: string,
): void {
  if (entries.has(normalizeZipPath(partName))) {
    throw new TypeError(`DOCX ${label} "${partName}" is already present.`)
  }
}

/**
 * Rejects duplicate part entries unless the part explicitly replaces a base fallback.
 *
 * @param entries - Existing archive entries.
 * @param part - Candidate package part plan.
 */
export function assertPartEntryMaterializable(
  entries: Map<string, string | Uint8Array>,
  part: DocxPackagePartPlan,
): void {
  if (!entries.has(normalizeZipPath(part.name)) || part.mergePolicy === 'replace-base-fallback') return
  throw new TypeError(`DOCX part "${part.name}" is already present.`)
}

/**
 * Rejects part plans that attempt to overwrite package-owned infrastructure entries.
 *
 * @param partName - Candidate absolute OPC part name.
 */
export function assertMaterializablePartName(partName: string): void {
  const path = normalizeZipPath(partName)
  if (path === '[Content_Types].xml' || path === '_rels/.rels' || /(?:^|\/)_rels\/[^/]+\.rels$/u.test(path)) {
    throw new TypeError(`DOCX package infrastructure part "${partName}" is graph-owned.`)
  }
}

/**
 * Serializes one typed XML, template XML, raw XML, or binary package part.
 *
 * @param part - Package part plan.
 * @param plan - Complete compiled package plan for resolving symbolic relationship references.
 * @returns Serialized XML string or binary payload.
 */
export function serializePart(part: DocxPackagePartPlan, plan: DocxCompiledPackagePlan): string | Uint8Array {
  const relationshipIds = relationshipIdsForPart(plan, part.name)
  if (part.root !== undefined) {
    return serializeDocxXmlPlan(part.root, reference => {
      const id = relationshipIds.get(reference.key)
      if (id === undefined) {
        throw new TypeError(`DOCX part "${part.name}" references missing relationship "${reference.key}".`)
      }
      return id
    })
  }
  if (part.generatedXml !== undefined) {
    let xml = part.generatedXml.xml
    const placeholders = new Set<string>()
    for (const reference of part.generatedXml.relationships) {
      if (placeholders.has(reference.placeholder)) {
        throw new TypeError(`DOCX part "${part.name}" repeats relationship placeholder "${reference.placeholder}".`)
      }
      placeholders.add(reference.placeholder)
      const id = relationshipIds.get(reference.relationshipKey)
      if (id === undefined) {
        throw new TypeError(`DOCX part "${part.name}" references missing relationship "${reference.relationshipKey}".`)
      }
      const token = `="${reference.placeholder}"`
      if (!xml.includes(token)) {
        throw new TypeError(`DOCX part "${part.name}" is missing relationship attribute placeholder "${reference.placeholder}".`)
      }
      xml = xml.replaceAll(token, `="${escapeXml(id)}"`)
    }
    return xml
  }
  if (part.unsafeXml !== undefined) return part.unsafeXml.xml
  if (part.data !== undefined) return part.data
  throw new TypeError(`DOCX package part "${part.name}" has no payload.`)
}

/**
 * Extracts the lowercase file extension from an OPC part path.
 *
 * @param partName - Absolute OPC part name.
 * @returns Lowercase file extension without a leading dot.
 */
export function extensionOf(partName: string): string {
  const file = partName.split('/').at(-1) ?? ''
  const dot = file.lastIndexOf('.')
  if (dot <= 0 || dot === file.length - 1) {
    throw new TypeError(`DOCX resource "${partName}" has no extension.`)
  }
  return file.slice(dot + 1).toLowerCase()
}

/**
 * Indexes allocated relationship identifiers owned by one source part.
 *
 * @param plan - Compiled package plan.
 * @param sourcePart - Source OPC part name.
 * @returns Map from semantic relationship key to allocated id.
 */
function relationshipIdsForPart(plan: DocxCompiledPackagePlan, sourcePart: string): ReadonlyMap<string, string> {
  return new Map(plan.relationships
    .filter(relationship => relationship.plan.sourcePart === sourcePart)
    .map(relationship => [relationship.plan.key, relationship.id]))
}
