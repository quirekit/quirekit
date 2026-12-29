import { resolveLimits } from '../binary/limits'
import { DocReadError } from '../errors'
import { openCompoundFile } from './reader'

/**
 * Reads one stream directly under the root of a compound file, such as the data of an embedded object.
 * @param bytes - Complete compound file.
 * @param name - Stream name, compared without case.
 * @returns Stream bytes, or undefined when the file is no compound file, is damaged, or has no such stream.
 */
export function readCompoundStream(bytes: Uint8Array, name: string): Uint8Array | undefined {
  try { return openCompoundFile(bytes, resolveLimits({}), 'requested').readRootStream(name) }
  catch (error) {
    if (error instanceof DocReadError) return undefined
    throw error
  }
}
