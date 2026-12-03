import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { SaxesParser } from 'saxes'
import { describe, expect, it } from 'vitest'
import type { DocxPackageSourcePlan } from '@quirekit/lit-docx-contract'
import { convertDocToDocx } from '../api'
import {
  appendRelationship,
  declareMissingPrefixes,
  ensureContentTypeDefault,
  ensureContentTypeOverride,
  escapeXml,
  imageExtension,
  isBookmarkRelationshipTarget,
  materializeNewDocxPackagePlan,
  relationshipPartPath,
  relativeRelationshipTarget,
  resolveDocxPackageSourcePlan,
  serializeDocxXmlPlan,
} from './index'

const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const relsNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const chineseBasicDoc = new Uint8Array(readFileSync(new URL('../../testing/fixtures/word-mac/chinese-basic.doc', import.meta.url)))
const numberedBasicDoc = new Uint8Array(readFileSync(new URL('../../testing/fixtures/word-mac-numbering/numbered-basic.doc', import.meta.url)))
const numberedZeroStartDoc = new Uint8Array(readFileSync(new URL('../../testing/fixtures/word-mac-zero-start/numbered-zero-start.doc', import.meta.url)))

/**
 * Verifies that an XML string is well-formed with namespace checking enabled.
 *
 * @param xml - Serialized XML document.
 */
function assertWellFormedXml(xml: string): void {
  const parser = new SaxesParser({ xmlns: true })
  parser.on('error', error => { throw error })
  parser.write(xml).close()
}

describe('built-in DOCX package identity allocator', () => {
  it('allocates deterministic media extensions, avoids part collisions, and preserves fixed relationship ids', () => {
    expect(imageExtension('image/png')).toBe('png')
    expect(imageExtension('image/jpeg')).toBe('jpeg')
    expect(imageExtension('image/gif')).toBe('gif')
    expect(imageExtension('image/bmp')).toBe('bmp')
    expect(imageExtension('image/webp')).toBe('webp')
    expect(imageExtension('image/svg+xml')).toBe('svg')
    expect(imageExtension('image/x-emf')).toBe('emf')
    expect(imageExtension('image/x-wmf')).toBe('wmf')
    expect(imageExtension('image/x-pict')).toBe('pict')
    expect(imageExtension('image/tiff')).toBe('tiff')
    expect(imageExtension('application/octet-stream')).toBe('bin')

    const source: DocxPackageSourcePlan = {
      parts: [
        { name: '/word/media/resource1.png', contentType: 'image/png', data: Uint8Array.of(1) },
        { name: '/word/document.xml', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
          root: { namespaceUri: wordNamespace, prefix: 'w', localName: 'document', attributes: [], children: [] } },
      ],
      resources: [
        { key: 'img:1', kind: 'image', mediaType: 'image/png', data: Uint8Array.of(137, 80, 78, 71) },
        { key: 'emb:1', kind: 'embedding', mediaType: 'application/octet-stream', data: Uint8Array.of(9, 8) },
      ],
      relationships: [
        { key: 'rel:fixed', sourcePart: '/word/document.xml', relationshipType: `${relsNamespace}/image`, target: 'img:1', targetMode: 'internal', fixedId: 'rId1' },
        { key: 'rel:auto', sourcePart: '/word/document.xml', relationshipType: `${relsNamespace}/package`, target: 'emb:1', targetMode: 'internal' },
        { key: 'rel:root', sourcePart: '/', relationshipType: `${relsNamespace}/officeDocument`, target: '/word/document.xml', targetMode: 'internal' },
      ],
    }
    const compiled = resolveDocxPackageSourcePlan(source)
    expect(compiled.resources.map(item => [item.id, item.partName])).toEqual([
      ['resource2', '/word/media/resource2.png'],
      ['resource3', '/word/embeddings/resource3.bin'],
    ])
    expect(compiled.relationships.map(item => [item.plan.key, item.id])).toEqual([
      ['rel:fixed', 'rId1'],
      ['rel:auto', 'rId2'],
      ['rel:root', 'rId1'],
    ])
  })

  it('rejects duplicate parts, resource keys, relationship keys, and conflicting fixed ids', () => {
    const docPart = { name: '/word/document.xml', contentType: 'application/xml', unsafeXml: { kind: 'unsafe-xml' as const, xml: '<w:document/>', reason: 'test', authority: 'authoring' as const } }
    expect(() => resolveDocxPackageSourcePlan({ parts: [docPart, docPart], resources: [], relationships: [] })).toThrow(/already owned/)
    expect(() => resolveDocxPackageSourcePlan({
      parts: [],
      resources: [{ key: 'a', kind: 'image' }, { key: 'a', kind: 'image' }],
      relationships: [],
    })).toThrow(/already owned/)
    expect(() => resolveDocxPackageSourcePlan({
      parts: [],
      resources: [],
      relationships: [
        { key: 'r1', sourcePart: '/', relationshipType: 't', target: '/a', targetMode: 'internal', fixedId: 'rId5' },
        { key: 'r2', sourcePart: '/', relationshipType: 't', target: '/b', targetMode: 'internal', fixedId: 'rId5' },
      ],
    })).toThrow(/already owned/)
  })
})

describe('built-in OPC and XML serialization helpers', () => {
  it('computes OPC paths, relative targets, bookmark hyperlinks, and content-type registrations', () => {
    expect(relationshipPartPath('/')).toBe('_rels/.rels')
    expect(relationshipPartPath('/word/document.xml')).toBe('word/_rels/document.xml.rels')
    expect(relativeRelationshipTarget('/', '/word/document.xml')).toBe('word/document.xml')
    expect(relativeRelationshipTarget('/word/document.xml', '/word/media/resource1.png')).toBe('media/resource1.png')
    expect(relativeRelationshipTarget('/word/charts/chart1.xml', '/word/styles.xml')).toBe('../styles.xml')
    expect(isBookmarkRelationshipTarget(`${relsNamespace}/hyperlink`, '#Section_1')).toBe(true)
    expect(isBookmarkRelationshipTarget(`${relsNamespace}/hyperlink`, 'https://example.com')).toBe(false)

    const rels = appendRelationship(undefined, { id: 'rId1', type: `${relsNamespace}/hyperlink`, target: 'https://example.com/?a=1&b=2', external: true })
    expect(rels).toContain('Target="https://example.com/?a=1&amp;b=2" TargetMode="External"')
    expect(() => appendRelationship(rels, { id: 'rId1', type: 't', target: 'x', external: false })).toThrow(/already present/)

    const base = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'
    const withDefault = ensureContentTypeDefault(base, 'png', 'image/png')
    expect(ensureContentTypeDefault(withDefault, 'png', 'image/png')).toBe(withDefault)
    expect(() => ensureContentTypeDefault(withDefault, 'png', 'image/jpeg')).toThrow(/already/)
    const withOverride = ensureContentTypeOverride(withDefault, '/word/document.xml', 'application/xml')
    expect(ensureContentTypeOverride(withOverride, '/word/document.xml', 'application/xml')).toBe(withOverride)
    expect(() => ensureContentTypeOverride(withOverride, '/word/document.xml', 'text/xml')).toThrow(/already/)
  })

  it('escapes XML, resolves symbolic relationships, and declares missing standard prefixes', () => {
    expect(escapeXml(`a&b<c>"d"'e'`)).toBe('a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;')
    const xml = serializeDocxXmlPlan({
      namespaceUri: wordNamespace,
      prefix: 'w',
      localName: 'document',
      attributes: [],
      children: [{
        namespaceUri: wordNamespace,
        prefix: 'w',
        localName: 'hyperlink',
        attributes: [{ namespaceUri: relsNamespace, prefix: 'r', localName: 'id', value: { kind: 'relationship-reference', key: 'link:1' } }],
        children: ['Hello & <World>'],
      }],
    }, ref => (ref.key === 'link:1' ? 'rId7' : ''))
    expect(xml).toContain('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"')
    expect(xml).toContain('xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')
    expect(xml).toContain('<w:hyperlink r:id="rId7">Hello &amp; &lt;World&gt;</w:hyperlink>')
    assertWellFormedXml(xml)

    const patched = declareMissingPrefixes('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><pic:pic><a:blip r:embed="rId1"/></pic:pic></w:document>')
    expect(patched).toContain('xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"')
    expect(patched).toContain('xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"')
    expect(patched).toContain('xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')
    assertWellFormedXml(patched)
  })
})

describe('built-in DOCX ZIP materializer and standalone DOC conversion', () => {
  it('materializes media, external/bookmark relationships, and deterministic archives', async () => {
    const plan = resolveDocxPackageSourcePlan({
      resources: [
        { key: 'img:png', kind: 'image', mediaType: 'image/png', data: Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10) },
        { key: 'bin:raw', kind: 'embedding', mediaType: 'application/vnd.custom', data: Uint8Array.of(1, 2, 3) },
      ],
      parts: [{
        name: '/word/document.xml',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
        root: {
          namespaceUri: wordNamespace,
          prefix: 'w',
          localName: 'document',
          attributes: [],
          children: [{
            namespaceUri: wordNamespace,
            prefix: 'w',
            localName: 'body',
            attributes: [],
            children: [{
              namespaceUri: wordNamespace,
              prefix: 'w',
              localName: 'p',
              attributes: [{ namespaceUri: relsNamespace, prefix: 'r', localName: 'id', value: { kind: 'relationship-reference', key: 'doc:img' } }],
              children: [],
            }],
          }],
        },
      }],
      relationships: [
        { key: 'root:doc', sourcePart: '/', relationshipType: `${relsNamespace}/officeDocument`, target: '/word/document.xml', targetMode: 'internal' },
        { key: 'doc:img', sourcePart: '/word/document.xml', relationshipType: `${relsNamespace}/image`, target: 'img:png', targetMode: 'internal' },
        { key: 'doc:bin', sourcePart: '/word/document.xml', relationshipType: `${relsNamespace}/package`, target: 'bin:raw', targetMode: 'internal' },
        { key: 'doc:ext', sourcePart: '/word/document.xml', relationshipType: `${relsNamespace}/hyperlink`, target: 'https://quirekit.com', targetMode: 'external' },
        { key: 'doc:bm', sourcePart: '/word/document.xml', relationshipType: `${relsNamespace}/hyperlink`, target: '#Heading1', targetMode: 'internal' },
      ],
    })
    const first = await materializeNewDocxPackagePlan(plan)
    const second = await materializeNewDocxPackagePlan(plan)
    expect(first).toEqual(second)
    expect(first.byteOffset).toBe(0)
    expect(first.byteLength).toBe(first.buffer.byteLength)

    const entries = unzipSync(first)
    expect(Object.keys(entries).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'word/_rels/document.xml.rels',
      'word/document.xml',
      'word/embeddings/resource2.bin',
      'word/media/resource1.png',
    ])
    const contentTypes = strFromU8(entries['[Content_Types].xml']!)
    expect(contentTypes).toContain('<Default Extension="png" ContentType="image/png"/>')
    expect(contentTypes).toContain('<Override PartName="/word/embeddings/resource2.bin" ContentType="application/vnd.custom"/>')
    const relsXml = strFromU8(entries['word/_rels/document.xml.rels']!)
    expect(relsXml).toContain('Target="media/resource1.png"')
    expect(relsXml).toContain('Target="embeddings/resource2.bin"')
    expect(relsXml).toContain('Target="https://quirekit.com" TargetMode="External"')
    expect(relsXml).toContain('Target="#Heading1"')
    for (const [name, data] of Object.entries(entries)) {
      if (name.endsWith('.xml') || name.endsWith('.rels')) assertWellFormedXml(strFromU8(data))
    }
  })

  it.each([
    ['chinese-basic.doc', chineseBasicDoc, false],
    ['numbered-basic.doc', numberedBasicDoc, true],
    ['numbered-zero-start.doc', numberedZeroStartDoc, true],
  ])('converts real fixture %s into a valid deterministic .docx without any external runtime', async (_name, input, expectNumbering) => {
    const first = await convertDocToDocx(input)
    const second = await convertDocToDocx(input, { lossPolicy: 'best-effort' })
    expect(first.docx).toEqual(second.docx)
    expect(first.report.route).toBe('doc-ooxml-docx')

    const entries = unzipSync(first.docx)
    expect(entries['[Content_Types].xml']).toBeDefined()
    expect(entries['_rels/.rels']).toBeDefined()
    expect(entries['word/document.xml']).toBeDefined()
    expect(entries['word/_rels/document.xml.rels']).toBeDefined()
    expect(entries['word/styles.xml']).toBeDefined()
    expect(entries['word/fontTable.xml']).toBeDefined()
    if (expectNumbering) expect(entries['word/numbering.xml']).toBeDefined()

    const rootRels = strFromU8(entries['_rels/.rels']!)
    expect(rootRels).toContain('Target="word/document.xml"')
    for (const [path, bytes] of Object.entries(entries)) {
      if (path.endsWith('.xml') || path.endsWith('.rels')) assertWellFormedXml(strFromU8(bytes))
    }
  })
})
