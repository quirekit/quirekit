/**
 * Escapes text for an XML text node or quoted attribute.
 *
 * The apostrophe stays numeric: formula engines such as MathJax do not know `&apos;` by name.
 * @param value - Untrusted author text.
 * @returns XML-safe text.
 */
export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}
