import type {
  DocxRelationshipReference,
  DocxXmlAttributePlan,
  DocxXmlChildPlan,
  DocxXmlElementPlan,
} from '@quirekit/lit-docx-contract'
import type { DocxRelationshipReferenceResolver } from './types'

/**
 * Serializes one namespace-aware XML element plan into a standalone UTF-8 XML document.
 *
 * @param root - Typed XML root element plan.
 * @param resolveRelationship - Optional resolver for symbolic relationship attribute references.
 * @returns Complete XML document string with root namespace declarations.
 */
export function serializeDocxXmlPlan(
  root: DocxXmlElementPlan,
  resolveRelationship?: DocxRelationshipReferenceResolver,
): string {
  const namespaces = new Map<string, string>()
  collectNamespaces(root, namespaces)
  const declarations = [...namespaces.entries()]
    .map(([prefix, uri]) => ` xmlns${prefix.length === 0 ? '' : `:${prefix}`}="${escapeXml(uri)}"`)
    .join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${serializeElement(root, declarations, resolveRelationship)}`
}

/**
 * Escapes raw text or attribute values for safe XML serialization.
 *
 * @param value - Unescaped XML text or attribute value.
 * @returns XML-escaped string.
 */
export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/**
 * Serializes one element node and its ordered children.
 *
 * @param element - Element plan to serialize.
 * @param rootDeclarations - Namespace declaration string emitted only on the root element.
 * @param resolveRelationship - Optional symbolic relationship resolver.
 * @returns Serialized XML element fragment.
 */
function serializeElement(
  element: DocxXmlElementPlan,
  rootDeclarations = '',
  resolveRelationship?: DocxRelationshipReferenceResolver,
): string {
  const name = qualifiedName(element.prefix, element.localName)
  const attributes = element.attributes
    .map(attribute => serializeAttribute(attribute, resolveRelationship))
    .join('')
  if (element.children.length === 0) return `<${name}${rootDeclarations}${attributes}/>`
  return `<${name}${rootDeclarations}${attributes}>`
    + element.children.map(child => serializeChild(child, resolveRelationship)).join('')
    + `</${name}>`
}

/**
 * Serializes one element child or escaped text node.
 *
 * @param child - Element plan or literal text string.
 * @param resolveRelationship - Optional symbolic relationship resolver.
 * @returns Serialized XML fragment.
 */
function serializeChild(
  child: DocxXmlChildPlan,
  resolveRelationship?: DocxRelationshipReferenceResolver,
): string {
  return typeof child === 'string'
    ? escapeXml(child)
    : serializeElement(child, '', resolveRelationship)
}

/**
 * Serializes one attribute plan, resolving symbolic relationship references when present.
 *
 * @param attribute - Typed attribute plan.
 * @param resolveRelationship - Optional symbolic relationship resolver.
 * @returns Leading-space XML attribute fragment.
 */
function serializeAttribute(
  attribute: DocxXmlAttributePlan,
  resolveRelationship?: DocxRelationshipReferenceResolver,
): string {
  const name = qualifiedName(attribute.prefix, attribute.localName)
  const value = typeof attribute.value === 'object'
    ? resolveRelationshipValue(attribute.value, resolveRelationship)
    : String(attribute.value)
  return ` ${name}="${escapeXml(value)}"`
}

/**
 * Resolves one symbolic relationship reference or throws when no resolver was provided.
 *
 * @param reference - Symbolic relationship reference.
 * @param resolveRelationship - Part-scoped relationship resolver.
 * @returns Allocated part-local relationship identifier.
 */
function resolveRelationshipValue(
  reference: DocxRelationshipReference,
  resolveRelationship?: DocxRelationshipReferenceResolver,
): string {
  if (resolveRelationship === undefined) {
    throw new TypeError(`DOCX relationship reference "${reference.key}" was not resolved.`)
  }
  return resolveRelationship(reference)
}

/**
 * Collects all element and attribute namespace bindings across a typed XML tree.
 *
 * @param element - Current element plan.
 * @param namespaces - Mutable prefix-to-URI table populated in document order.
 */
function collectNamespaces(element: DocxXmlElementPlan, namespaces: Map<string, string>): void {
  registerNamespace(element.prefix ?? '', element.namespaceUri, namespaces)
  for (const attribute of element.attributes) {
    if (attribute.namespaceUri.length === 0) continue
    registerNamespace(attribute.prefix ?? '', attribute.namespaceUri, namespaces)
  }
  for (const child of element.children) {
    if (typeof child !== 'string') collectNamespaces(child, namespaces)
  }
}

/**
 * Records a namespace binding while rejecting conflicting URIs for the same prefix.
 *
 * @param prefix - Namespace prefix, or empty string for the default namespace.
 * @param uri - Namespace URI.
 * @param namespaces - Mutable prefix-to-URI table.
 */
function registerNamespace(prefix: string, uri: string, namespaces: Map<string, string>): void {
  const existing = namespaces.get(prefix)
  if (existing !== undefined && existing !== uri) {
    throw new TypeError(`DOCX XML prefix "${prefix}" maps to both "${existing}" and "${uri}".`)
  }
  namespaces.set(prefix, uri)
}

/**
 * Formats an optional prefix and local name into an XML qualified name.
 *
 * @param prefix - Optional namespace prefix.
 * @param localName - Local XML name.
 * @returns Qualified XML name.
 */
function qualifiedName(prefix: string | undefined, localName: string): string {
  return prefix === undefined || prefix.length === 0 ? localName : `${prefix}:${localName}`
}
