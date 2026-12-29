import { writeCompoundFile } from '../../compound/writer'
import { DocReadError } from '../../errors'
import { readPictureReference } from '../../word/pictures/reference'
import { findSourceInterval } from '../source/lookup'
import type { ConversionSource } from '../source/types'
import type { EmbeddedObjectSource } from './types'

/**
 * Reads the equation behind an `EMBED` field. The field separator carries the
 * object identity, which names a storage of the document's object pool.
 * @param source - Story that owns the field.
 * @param start - Position of the field's begin control.
 * @param separator - Position of the field's separator.
 * @returns Object with its data, or undefined for other objects and unreadable data.
 */
export function readEmbeddedEquation(source: ConversionSource, start: number, separator: number): EmbeddedObjectSource | undefined {
  const program = /^\s*EMBED\s+(Equation\.\w+)/iu.exec(source.storage.text.slice(start + 1, Math.min(separator, start + 200)))?.[1]
  const run = findSourceInterval(source.runs, separator)
  if (!program || !source.runs[run]) return undefined
  try {
    const { offset: id } = readPictureReference(source.runOperations[run]!, source.context.reader)
    const storage = id === null ? undefined : source.container.readStorage(['ObjectPool', `_${id}`])
    if (id === null || !storage?.streams.some(stream => stream.name === 'Equation Native')) return undefined
    return { id, program, bytes: writeCompoundFile(storage.streams, storage.classId) }
  } catch (error) {
    // The picture still shows an equation whose stored data is damaged.
    if (error instanceof DocReadError && ['invalid-cfb', 'invalid-picture-data'].includes(error.code)) return undefined
    throw error
  }
}
