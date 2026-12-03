import { SaxesParser } from 'saxes'
import type { DocxCompiledPackagePlan } from '@quirekit/lit-docx-contract'
import { relationshipPartPath } from './opc'

const relationshipsNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships'

/**
 * Writes explicit zero-edge relationship documents after checking they do not conflict with edges.
 *
 * @param entries - Mutable archive entries.
 * @param plan - Compiled package plan.
 */
export function materializeEmptyRelationshipParts(
  entries: Map<string, string | Uint8Array>,
  plan: DocxCompiledPackagePlan,
): void {
  const ownersWithEdges = new Set(plan.relationships.map(relationship => relationship.plan.sourcePart))
  for (const part of plan.parts) {
    if (part.emptyRelationshipsXml === undefined) continue
    assertEmptyRelationshipsXml(part.emptyRelationshipsXml)
    if (ownersWithEdges.has(part.name)) {
      throw new TypeError(`opc-empty-relationships-conflicting-owner: ${part.name}`)
    }
    writePreservedRelationships(entries, part.name, part.emptyRelationshipsXml)
  }
}

/**
 * Writes a preserved `.rels` document after verifying it carries the allocated fixed relationship id.
 *
 * @param entries - Mutable archive entries.
 * @param sourcePart - Owning OPC part name.
 * @param id - Fixed relationship identifier.
 * @param xml - Preserved relationship XML.
 */
export function materializePreservedRelationshipPart(
  entries: Map<string, string | Uint8Array>,
  sourcePart: string,
  id: string,
  xml: string,
): void {
  const escapedId = id.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  if (!new RegExp(`\\bId=(['"])${escapedId}\\1`, 'u').test(xml)) {
    throw new TypeError(`Preserved DOCX relationships for "${sourcePart}" do not contain "${id}".`)
  }
  writePreservedRelationships(entries, sourcePart, xml)
}

/**
 * Stores one preserved relationship XML while rejecting conflicting preserved sources for the same owner.
 *
 * @param entries - Mutable archive entries.
 * @param sourcePart - Owning OPC part name.
 * @param xml - Preserved relationship XML.
 */
function writePreservedRelationships(entries: Map<string, string | Uint8Array>, sourcePart: string, xml: string): void {
  const path = relationshipPartPath(sourcePart)
  const existing = entries.get(path)
  if (existing !== undefined && existing !== xml) {
    throw new TypeError(`DOCX relationship part for "${sourcePart}" has conflicting preserved sources.`)
  }
  entries.set(path, xml)
}

/**
 * Validates that a preserved empty relationship document is well-formed XML with an empty OPC root.
 *
 * @param xml - Candidate empty relationships XML.
 */
function assertEmptyRelationshipsXml(xml: string): void {
  if (typeof xml !== 'string' || /<!DOCTYPE\b/iu.test(xml)) {
    throw new TypeError('opc-empty-relationships-invalid-xml')
  }
  const parser = new SaxesParser({ xmlns: true })
  let roots = 0
  let invalidDocument = false
  parser.on('error', () => { throw new TypeError('opc-empty-relationships-invalid-xml') })
  parser.on('opentag', tag => {
    roots += 1
    if (roots > 1 || tag.local !== 'Relationships' || tag.uri !== relationshipsNamespace) {
      invalidDocument = true
    }
  })
  parser.on('text', text => { if (text.trim().length > 0) invalidDocument = true })
  parser.write(xml).close()
  if (roots !== 1 || invalidDocument) throw new TypeError('opc-empty-relationships-invalid-document')
}
