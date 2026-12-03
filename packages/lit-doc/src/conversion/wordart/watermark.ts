import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import type { FloatingPictureAxis } from '../../word/drawings/pictures/types'
import type { SourceWordArtWatermark } from '../../word/drawings/wordart/types'
import type { ProjectionContext } from '../xml/types'

/** VML namespaces of a native Word text watermark. */
const namespaces = { v: 'urn:schemas-microsoft-com:vml', o: 'urn:schemas-microsoft-com:office:office', w10: 'urn:schemas-microsoft-com:office:word' } as const
/** Standard equations of the plain-text WordArt preset: two parallel text boundaries. */
const formulas = ['sum #0 0 10800', 'prod #0 2 1', 'sum 21600 0 @1', 'sum 0 0 @2', 'sum 21600 0 @3', 'if @0 @3 0', 'if @0 21600 @1',
  'if @0 0 @2', 'if @0 @4 21600', 'mid @5 @6', 'mid @8 @5', 'mid @7 @8', 'mid @6 @7', 'sum @6 0 @5']

/** @param value - EMU. @returns Points with two decimals. */
const points = (value: number): string => `${Math.round(value / 127) / 100}pt`

/** @param axis - Source placement axis. @param horizontal - Axis selector. @returns VML position declarations. */
function position(axis: FloatingPictureAxis, horizontal: boolean): string[] {
  const name = horizontal ? 'horizontal' : 'vertical'
  return [...(axis.alignment ? [] : [`margin-${horizontal ? 'left' : 'top'}:${points(axis.offset)}`]),
    `mso-position-${name}:${axis.alignment ?? 'absolute'}`, `mso-position-${name}-relative:${axis.reference}`]
}

/**
 * Writes a header WordArt watermark as the native VML text watermark Word itself emits.
 * @param art - Source watermark.
 * @param ordinal - Unique watermark ordinal in the package.
 * @param context - Shared output owner.
 * @returns `w:pict` run content.
 */
export function wordArtWatermark(art: SourceWordArtWatermark, ordinal: number, context: ProjectionContext): DocxXmlElementPlan {
  /** @param prefix - VML namespace prefix. @param name - Local name. @param attributes - Attributes, `o:` keys in the office namespace. @param children - Child elements. @returns Element plan. */
  const element = (prefix: keyof typeof namespaces, name: string, attributes: Record<string, string | number> = {}, children: DocxXmlElementPlan[] = []) =>
    context.xml({ prefix, namespaceUri: namespaces[prefix], localName: name, children,
      attributes: Object.entries(attributes).map(([key, value]) => {
        const [space, local] = key.includes(':') ? key.split(':') as [keyof typeof namespaces, string] : [undefined, key]
        return space ? { prefix: space, namespaceUri: namespaces[space], localName: local, value: String(value) } : { namespaceUri: '', localName: local, value: String(value) }
      }) })
  if (art.outlineFill) context.diagnose({ code: 'wordart-outline-approximated', kind: 'approximation', source: 'textbox',
    message: 'Outline-only WordArt is drawn filled with its line color.' })
  if (art.unprojected.length) context.diagnose({ code: 'wordart-properties-unprojected', kind: 'loss', source: 'textbox',
    message: `WordArt properties ${art.unprojected.join(', ')} require further interpretation.` })
  const style = ['position:absolute', ...position(art.placement.horizontal, true), ...position(art.placement.vertical, false),
    `width:${points(art.extent[0])}`, `height:${points(art.extent[1])}`, `rotation:${Math.round(art.rotation * 100) / 100}`,
    'z-index:-251656704', 'mso-wrap-edited:f', ...(art.flips.some(Boolean) ? [`flip:${art.flips[0] ? 'x' : ''}${art.flips[1] ? 'y' : ''}`] : [])].join(';')
  const font = [`font-family:"${art.font.replaceAll('"', '')}"`, `font-size:${art.size}pt`,
    ...(art.bold ? ['font-weight:bold'] : []), ...(art.italic ? ['font-style:italic'] : [])].join(';')
  const shapeType = element('v', 'shapetype', { id: '_x0000_t136', coordsize: '21600,21600', 'o:spt': 136, adj: 10800, path: 'm@7,l@8,m@5,21600l@6,21600e' }, [
    element('v', 'formulas', {}, formulas.map(eqn => element('v', 'f', { eqn }))),
    element('v', 'path', { textpathok: 't', 'o:connecttype': 'custom', 'o:connectlocs': '@9,0;@10,10800;@11,21600;@12,10800', 'o:connectangles': '270,180,90,0' }),
    element('v', 'textpath', { on: 't', fitshape: 't' }),
    element('o', 'lock', { 'v:ext': 'edit', text: 't', shapetype: 't' })])
  const shape = element('v', 'shape', { id: `PowerPlusWaterMarkObject${ordinal}`, 'o:spid': `_x0000_s${2048 + ordinal}`, type: '#_x0000_t136', style,
    'o:allowincell': 'f', fillcolor: `#${art.fill.color}`, stroked: 'f' }, [
    element('v', 'fill', { opacity: Math.round(art.fill.opacity * 1000) / 1000 }),
    element('v', 'textpath', { style: font, string: art.text.replace(/\n/gu, '\r\n') }),
    element('w10', 'wrap', { anchorx: art.placement.horizontal.reference, anchory: art.placement.vertical.reference })])
  return context.element('pict', {}, [shapeType, shape])
}
