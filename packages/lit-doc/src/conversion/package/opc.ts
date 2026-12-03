import { escapeXml } from './xml'
import type { DocxOpcRelationship } from './types'

const relationshipsNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships'
const contentTypesNamespace = 'http://schemas.openxmlformats.org/package/2006/content-types'
const hyperlinkRelationshipTypes = new Set<string>([
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
  'http://purl.oclc.org/ooxml/officeDocument/relationships/hyperlink',
])

/**
 * Creates the minimal OPC `[Content_Types].xml` document with standard `.rels` and `.xml` defaults.
 *
 * @returns Initial content-types XML document.
 */
export function contentTypesDocument(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    + `<Types xmlns="${contentTypesNamespace}">`
    + `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
    + `<Default Extension="xml" ContentType="application/xml"/>`
    + `</Types>`
}

/**
 * Computes the ZIP-relative `.rels` path that owns relationships for a given OPC source part.
 *
 * @param sourcePart - Absolute OPC source part name (such as `/` or `/word/document.xml`).
 * @returns ZIP-relative relationship part path.
 */
export function relationshipPartPath(sourcePart: string): string {
  const normalized = sourcePart.replace(/^\/+/u, '')
  const slash = normalized.lastIndexOf('/')
  const directory = slash < 0 ? '' : normalized.slice(0, slash + 1)
  const file = slash < 0 ? normalized : normalized.slice(slash + 1)
  return `${directory}_rels/${file}.rels`
}

/**
 * Computes a part-relative relationship target from two absolute OPC part names.
 *
 * @param sourcePart - Absolute OPC source part name.
 * @param targetPart - Absolute OPC target part name.
 * @returns Relative URI path from the source part's directory to the target part.
 */
export function relativeRelationshipTarget(sourcePart: string, targetPart: string): string {
  const source = sourcePart.replace(/^\/+/u, '').split('/')
  source.pop()
  const target = targetPart.replace(/^\/+/u, '').split('/')
  while (source.length > 0 && target.length > 0 && source[0] === target[0]) {
    source.shift()
    target.shift()
  }
  return `${'../'.repeat(source.length)}${target.join('/')}`
}

/**
 * Reports whether an internal hyperlink relationship points to a local bookmark fragment (`#name`).
 *
 * @param type - OPC relationship type URI.
 * @param target - Relationship target string.
 * @returns True when the relationship is a local bookmark hyperlink.
 */
export function isBookmarkRelationshipTarget(type: string, target: string): boolean {
  return hyperlinkRelationshipTypes.has(type) && bookmarkFragment(target) !== undefined
}

/**
 * Appends one allocated relationship entry to an existing or fresh `.rels` XML document.
 *
 * @param xml - Existing relationship XML, or undefined to create a new document.
 * @param relationship - Relationship record with an already allocated id.
 * @returns Updated `.rels` XML document.
 */
export function appendRelationship(xml: string | undefined, relationship: DocxOpcRelationship): string {
  const source = xml ?? relationshipDocument()
  if (hasRelationshipId(source, relationship.id)) {
    throw new TypeError(`DOCX relationship id "${relationship.id}" is already present.`)
  }
  const entry = `<Relationship Id="${escapeXml(relationship.id)}"`
    + ` Type="${escapeXml(relationship.type)}"`
    + ` Target="${escapeXml(relationship.target)}"`
    + (relationship.external ? ' TargetMode="External"' : '')
    + '/>'
  if (!source.includes('</Relationships>')) throw new TypeError('Invalid OPC relationships part.')
  return source.replace('</Relationships>', `${entry}</Relationships>`)
}

/**
 * Ensures `[Content_Types].xml` contains a matching `<Override>` for one OPC part.
 *
 * @param xml - Current `[Content_Types].xml` document.
 * @param partName - Absolute OPC part name.
 * @param contentType - Expected MIME content type.
 * @returns Updated `[Content_Types].xml` document.
 */
export function ensureContentTypeOverride(xml: string, partName: string, contentType: string): string {
  const existing = readContentTypeAttribute(xml, 'Override', 'PartName', partName, 'ContentType')
  if (existing === contentType) return xml
  if (existing !== undefined) {
    throw new TypeError(`DOCX content type for "${partName}" is already "${existing}".`)
  }
  const entry = `<Override PartName="${escapeXml(partName)}" ContentType="${escapeXml(contentType)}"/>`
  return insertBeforeTypesEnd(xml, entry)
}

/**
 * Ensures `[Content_Types].xml` contains a matching `<Default>` for one file extension.
 *
 * @param xml - Current `[Content_Types].xml` document.
 * @param extension - Lowercase file extension without a leading dot.
 * @param contentType - Expected MIME content type.
 * @returns Updated `[Content_Types].xml` document.
 */
export function ensureContentTypeDefault(xml: string, extension: string, contentType: string): string {
  const existing = readContentTypeAttribute(xml, 'Default', 'Extension', extension, 'ContentType')
  if (existing === contentType) return xml
  if (existing !== undefined) {
    throw new TypeError(`DOCX default content type for ".${extension}" is already "${existing}".`)
  }
  const entry = `<Default Extension="${escapeXml(extension)}" ContentType="${escapeXml(contentType)}"/>`
  return insertBeforeTypesEnd(xml, entry)
}

/**
 * Extracts a validated local bookmark name from a `#fragment` hyperlink target.
 *
 * @param target - Candidate hyperlink target.
 * @returns Decoded bookmark name, or undefined when the target is not a valid local bookmark fragment.
 */
function bookmarkFragment(target: string): string | undefined {
  if (!/^#[^#\u0000-\u0020\u007f]+$/u.test(target)) return undefined
  let bookmark = target.slice(1)
  try { bookmark = decodeURIComponent(bookmark) } catch { /* Producers may store literal percent signs. */ }
  return /^[^#\s\u0000-\u0020\u007f-\u009f]+$/u.test(bookmark) ? bookmark : undefined
}

/**
 * Creates an empty OPC relationships document.
 *
 * @returns Empty `.rels` XML document string.
 */
function relationshipDocument(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    + `<Relationships xmlns="${relationshipsNamespace}"></Relationships>`
}

/**
 * Checks whether a relationship identifier is already declared in a `.rels` document.
 *
 * @param xml - Relationship XML document.
 * @param id - Candidate part-local identifier.
 * @returns True when the identifier already exists.
 */
function hasRelationshipId(xml: string, id: string): boolean {
  return new RegExp(`\\bId=(['"])${escapeRegExp(id)}\\1`, 'u').test(xml)
}

/**
 * Reads an attribute from the first matching `Default` or `Override` entry in `[Content_Types].xml`.
 *
 * @param xml - Content-types XML document.
 * @param element - Tag name (`Default` or `Override`).
 * @param matchAttribute - Attribute name used to locate the entry.
 * @param matchValue - Attribute value that identifies the entry.
 * @param readAttribute - Attribute name whose value should be returned.
 * @returns Matched attribute value, or undefined when absent.
 */
function readContentTypeAttribute(
  xml: string,
  element: 'Default' | 'Override',
  matchAttribute: string,
  matchValue: string,
  readAttribute: string,
): string | undefined {
  const entryPattern = new RegExp(`<${element}\\b[^>]*>`, 'gu')
  for (const match of xml.matchAll(entryPattern)) {
    const entry = match[0] ?? ''
    if (readXmlAttribute(entry, matchAttribute) !== matchValue) continue
    return readXmlAttribute(entry, readAttribute)
  }
  return undefined
}

/**
 * Reads one attribute value from a serialized XML start/empty tag.
 *
 * @param xml - Single XML tag string.
 * @param name - Attribute name.
 * @returns Raw attribute value, or undefined.
 */
function readXmlAttribute(xml: string, name: string): string | undefined {
  return new RegExp(`\\b${escapeRegExp(name)}=(['"])(.*?)\\1`, 'u').exec(xml)?.[2]
}

/**
 * Inserts one `<Default>` or `<Override>` tag immediately before `</Types>`.
 *
 * @param xml - Existing `[Content_Types].xml` document.
 * @param entry - Serialized XML entry.
 * @returns Updated XML document.
 */
function insertBeforeTypesEnd(xml: string, entry: string): string {
  if (!xml.includes('</Types>')) throw new TypeError('Invalid OPC content-types part.')
  return xml.replace('</Types>', `${entry}</Types>`)
}

/**
 * Escapes regular expression metacharacters in a literal string.
 *
 * @param value - Raw string literal.
 * @returns Escaped regular expression source.
 */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}
