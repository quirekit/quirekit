import type { DocxXmlAttributePlan, DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import type { SourcePictureFrame } from '../../word/pictures/types'
import type { PictureGeometry } from '../pictures/types'
import type { ProjectionContext } from '../xml/types'
import type { EmbeddedObjectSource } from './types'

const namespaces = { v: 'urn:schemas-microsoft-com:vml', o: 'urn:schemas-microsoft-com:office:office',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships' } as const

/**
 * Writes an embedded object with its preview picture, as Word stores it.
 * @param object - Object data and identity.
 * @param picture - Preview occurrence.
 * @param geometry - Displayed size in EMU.
 * @param image - Symbolic relationship of the preview.
 * @param data - Symbolic relationship of the object.
 * @param id - Drawing identity in the document.
 * @param context - Shared output owner.
 * @returns `w:object` run content.
 */
export function embeddedObjectDrawing(object: EmbeddedObjectSource, picture: SourcePictureFrame, geometry: PictureGeometry, image: string, data: string,
  id: number, context: ProjectionContext): DocxXmlElementPlan {
  /** @param prefix - Namespace prefix. @param name - Local name. @param attributes - Attributes, with a prefix when they have one. @param children - Child elements. @returns Element plan. */
  const element = (prefix: 'v' | 'o', name: string, attributes: Record<string, DocxXmlAttributePlan['value']>, children: DocxXmlElementPlan[] = []) =>
    context.xml({ prefix, namespaceUri: namespaces[prefix], localName: name, children,
      attributes: Object.entries(attributes).map(([key, value]) => {
        const [space, local] = key.split(':') as [keyof typeof namespaces, string | undefined]
        return local ? { prefix: space, namespaceUri: namespaces[space], localName: local, value } : { namespaceUri: '', localName: key, value }
      }) })
  /** @param key - Symbolic relationship. @returns Reference resolved when the package is written. */
  const reference = (key: string) => ({ kind: 'relationship-reference', key }) as const
  /** @param value - EMU. @returns Points with two decimals. */
  const points = (value: number): string => `${Math.round(value / 127) / 100}pt`
  const crop = Object.fromEntries(['cropleft', 'croptop', 'cropright', 'cropbottom'].flatMap((side, index) => picture.crop[index] ? [[side, `${picture.crop[index]}f`]] : []))
  const shape = `_x0000_i${1024 + id}`
  return context.element('object', { dxaOrig: Math.round(picture.initialWidth), dyaOrig: Math.round(picture.initialHeight) }, [
    element('v', 'shape', { id: shape, style: `width:${points(geometry.width)};height:${points(geometry.height)}`, 'o:ole': '' }, [
      element('v', 'imagedata', { 'r:id': reference(image), 'o:title': '', ...crop })]),
    element('o', 'OLEObject', { Type: 'Embed', ProgID: object.program, ShapeID: shape, DrawAspect: 'Content', ObjectID: `_${object.id}`, 'r:id': reference(data) })])
}
