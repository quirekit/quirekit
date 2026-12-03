/** Standard OOXML namespace URIs keyed by canonical prefix (transitional bindings first). */
const standardUris: ReadonlyMap<string, string> = new Map<string, string>([
  ['w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'],
  ['v', 'urn:schemas-microsoft-com:vml'],
  ['o', 'urn:schemas-microsoft-com:office:office'],
  ['w10', 'urn:schemas-microsoft-com:office:word'],
  ['r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'],
  ['wp', 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'],
  ['wne', 'http://schemas.microsoft.com/office/word/2006/wordml'],
  ['m', 'http://schemas.openxmlformats.org/officeDocument/2006/math'],
  ['mc', 'http://schemas.openxmlformats.org/markup-compatibility/2006'],
  ['w14', 'http://schemas.microsoft.com/office/word/2010/wordml'],
  ['wps', 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape'],
  ['wp14', 'http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing'],
  ['wpg', 'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup'],
  ['wpi', 'http://schemas.microsoft.com/office/word/2010/wordprocessingInk'],
  ['wpc', 'http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas'],
  ['w15', 'http://schemas.microsoft.com/office/word/2012/wordml'],
  ['a', 'http://schemas.openxmlformats.org/drawingml/2006/main'],
  ['a14', 'http://schemas.microsoft.com/office/drawing/2010/main'],
  ['a15', 'http://schemas.microsoft.com/office/drawing/2012/main'],
  ['a16', 'http://schemas.microsoft.com/office/drawing/2014/main'],
  ['pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture'],
  ['pic14', 'http://schemas.microsoft.com/office/drawing/2010/picture'],
  ['c', 'http://schemas.openxmlformats.org/drawingml/2006/chart'],
  ['dgm', 'http://schemas.openxmlformats.org/drawingml/2006/diagram'],
  ['lc', 'http://schemas.openxmlformats.org/drawingml/2006/lockedCanvas'],
  ['sl', 'http://schemas.openxmlformats.org/schemaLibrary/2006/main'],
  ['w16', 'http://schemas.microsoft.com/office/word/2018/wordml'],
  ['w16se', 'http://schemas.microsoft.com/office/word/2015/wordml/symex'],
  ['w16cid', 'http://schemas.microsoft.com/office/word/2016/wordml/cid'],
  ['w16cex', 'http://schemas.microsoft.com/office/word/2018/wordml/cex'],
  ['w16sdtdh', 'http://schemas.microsoft.com/office/word/2020/wordml/sdtdatahash'],
  ['w16du', 'http://schemas.microsoft.com/office/word/2023/wordml/word16du'],
  ['w16sdtfl', 'http://schemas.microsoft.com/office/word/2024/wordml/sdtformatlock'],
  ['w16cei', 'http://schemas.microsoft.com/office/word/2026/wordml/cei'],
  ['wp15', 'http://schemas.microsoft.com/office/word/2012/wordprocessingDrawing'],
  ['aink', 'http://schemas.microsoft.com/office/drawing/2016/ink'],
  ['am3d', 'http://schemas.microsoft.com/office/drawing/2017/model3d'],
  ['asvg', 'http://schemas.microsoft.com/office/drawing/2016/SVG/main'],
  ['cx', 'http://schemas.microsoft.com/office/drawing/2014/chartex'],
  ['cx1', 'http://schemas.microsoft.com/office/drawing/2015/9/8/chartex'],
  ['cx2', 'http://schemas.microsoft.com/office/drawing/2015/10/21/chartex'],
  ['cx3', 'http://schemas.microsoft.com/office/drawing/2016/5/9/chartex'],
  ['cx4', 'http://schemas.microsoft.com/office/drawing/2016/5/10/chartex'],
  ['cx5', 'http://schemas.microsoft.com/office/drawing/2016/5/11/chartex'],
  ['cx6', 'http://schemas.microsoft.com/office/drawing/2016/5/12/chartex'],
  ['cx7', 'http://schemas.microsoft.com/office/drawing/2016/5/13/chartex'],
  ['cx8', 'http://schemas.microsoft.com/office/drawing/2016/5/14/chartex'],
  ['ve', 'http://schemas.openxmlformats.org/markup-compatibility/2006'],
  ['oel', 'http://schemas.microsoft.com/office/2019/extlst'],
  ['xsi', 'http://www.w3.org/2001/XMLSchema-instance'],
])

const tagPattern = /<(\/?)([A-Za-z_][\w.:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/gu
const attributePattern = /\s([A-Za-z_][\w.-]*):([\w.-]+)\s*=/gu

/**
 * Adds missing standard OOXML namespace declarations onto the root element of every `word/*.xml` part.
 *
 * @param entries - Mutable archive entry map before ZIP serialization.
 */
export function declareUsedStandardNamespaces(entries: Map<string, string | Uint8Array>): void {
  for (const [name, content] of entries) {
    if (typeof content !== 'string' || !/^word\/.*\.xml$/u.test(name)) continue
    const declared = declareMissingPrefixes(content)
    if (declared !== content) entries.set(name, declared)
  }
}

/**
 * Inserts missing standard OOXML `xmlns:<prefix>` declarations on the root element of an XML part.
 *
 * @param xml - Serialized XML document.
 * @returns XML document with sorted standard namespace declarations added when needed.
 */
export function declareMissingPrefixes(xml: string): string {
  const missing = findUndeclaredPrefixes(xml)
  if (missing.size === 0) return xml
  const root = /<(?![?!])[A-Za-z_][^>]*>/u.exec(xml)
  if (root === null) return xml
  const insertAt = root.index + root[0].length - (root[0].endsWith('/>') ? 2 : 1)
  const declarations = [...missing]
    .sort()
    .map(prefix => ` xmlns:${prefix}="${standardUris.get(prefix)}"`)
    .join('')
  return xml.slice(0, insertAt) + declarations + xml.slice(insertAt)
}

/**
 * Tracks lexical namespace scopes across XML tags to find standard prefixes used without a binding.
 *
 * @param xml - Serialized XML document.
 * @returns Set of undeclared standard OOXML prefixes.
 */
function findUndeclaredPrefixes(xml: string): Set<string> {
  const scopes: Set<string>[] = [new Set(['xml', 'xmlns'])]
  const missing = new Set<string>()
  for (const match of xml.matchAll(tagPattern)) {
    const [, closing, name, attributes, selfClosing] = match
    if (closing) {
      if (scopes.length > 1) scopes.pop()
      continue
    }
    let scope = scopes.at(-1)!
    const used: string[] = []
    for (const attribute of attributes!.matchAll(attributePattern)) {
      if (attribute[1] !== 'xmlns') {
        used.push(attribute[1]!)
        continue
      }
      // Clone the parent scope only when a tag introduces a new namespace binding.
      if (scope === scopes.at(-1)) scope = new Set(scope)
      scope.add(attribute[2]!)
    }
    const colon = name!.indexOf(':')
    if (colon > 0) used.push(name!.slice(0, colon))
    for (const prefix of used) {
      if (!scope.has(prefix) && standardUris.has(prefix)) missing.add(prefix)
    }
    if (!selfClosing) scopes.push(scope)
  }
  return missing
}
