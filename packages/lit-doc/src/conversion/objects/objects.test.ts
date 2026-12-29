import { expect, it } from 'vitest'
import { readCompoundStream } from '../../compound'
import { DocReadError } from '../../errors'
import type { SourcePictureFrame } from '../../word/pictures/types'
import { serializeDocxXmlPlan } from '../package/xml'
import type { ConversionSource } from '../source/types'
import { createProjectionContext } from '../xml/context'
import { embeddedObjectDrawing } from './drawing'
import { readEmbeddedEquation } from './source'

/**
 * @param text - Story text with one field.
 * @param stream - Name of the object's stream.
 * @param failure - Error thrown while its storage is read.
 * @returns Only the source facts that locate an object.
 */
function source(text: string, stream = 'Equation Native', failure?: Error): ConversionSource {
  return { storage: { text }, runs: [{ start: 0, end: text.length }],
    runOperations: [[{ opcode: 0x6a03, operand: Uint8Array.of(7, 0, 0, 0) }, { opcode: 0x080a, operand: Uint8Array.of(1) }]],
    context: { reader: { consume() {} } },
    container: { readStorage(path: readonly string[]) {
      if (failure) throw failure
      return path.join('/') === 'ObjectPool/_7' ? { classId: new Uint8Array(16), streams: [{ name: stream, bytes: Uint8Array.of(1, 2) }] } : undefined
    } } } as unknown as ConversionSource
}

it('keeps the stored object of an equation field and leaves other objects to their picture', () => {
  const text = '\u0013 EMBED Equation.3 \u0014\u0001\u0015', separator = text.indexOf('\u0014')
  const object = readEmbeddedEquation(source(text), 0, separator)
  expect(object).toMatchObject({ id: 7, program: 'Equation.3' })
  expect(readCompoundStream(object!.bytes, 'Equation Native')).toEqual(Uint8Array.of(1, 2))
  expect(readEmbeddedEquation(source(text, 'Contents'), 0, separator)).toBeUndefined()
  expect(readEmbeddedEquation(source(text.replace('Equation.3', 'Excel.Sheet')), 0, separator)).toBeUndefined()
  expect(readEmbeddedEquation(source(text, undefined, new DocReadError('invalid-cfb', 'damaged')), 0, separator)).toBeUndefined()
})

it('writes the preview and the object as Word does', () => {
  const context = createProjectionContext({}, { codeUnits: 0, paragraphs: 0, characterRuns: 0, tables: 0, styles: 0, fonts: 0, sections: 0 })
  const picture = { initialWidth: 600, initialHeight: 300, crop: [0, 6554, 0, 0] } as unknown as SourcePictureFrame
  const plan = embeddedObjectDrawing({ id: 7, program: 'Equation.3', bytes: new Uint8Array() }, picture, { width: 381000, height: 190500, crop: [], rotation: 0 }, 'image', 'object', 3, context)
  expect(serializeDocxXmlPlan(plan, ({ key }) => `rId-${key}`).replaceAll(/<\?xml[^>]*\?>| xmlns:\w+="[^"]*"/gu, '')).toBe('<w:object w:dxaOrig="600" w:dyaOrig="300"><v:shape id="_x0000_i1027" style="width:30pt;height:15pt" o:ole="">'
    + '<v:imagedata r:id="rId-image" o:title="" croptop="6554f"/></v:shape><o:OLEObject Type="Embed" ProgID="Equation.3" ShapeID="_x0000_i1027" DrawAspect="Content" ObjectID="_7" r:id="rId-object"/></w:object>')
})
