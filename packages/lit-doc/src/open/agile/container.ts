import { concatBytes } from '@noble/hashes/utils'
import { utils, write } from 'cfb'

const root = 'Root Entry/'
const dataSpaces = '\u0006DataSpaces/'
const dataSpaceName = 'StrongEncryptionDataSpace'
const transformName = 'StrongEncryptionTransform'
const packageName = 'EncryptedPackage'

/** @param words - Standard DWORD fields. @returns Little-endian byte sequence. */
function dwords(...words: number[]): Uint8Array {
  const bytes = new Uint8Array(words.length * 4)
  const view = new DataView(bytes.buffer)
  words.forEach((word, index) => view.setUint32(index * 4, word, true))
  return bytes
}

/** @param value - Data spaces string. @returns Byte-length-prefixed UTF-16LE padded to a DWORD. */
function unicode(value: string): Uint8Array {
  const length = value.length * 2
  const bytes = new Uint8Array(4 + Math.ceil(length / 4) * 4)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, length, true)
  for (let index = 0; index < value.length; index++) view.setUint16(4 + index * 2, value.charCodeAt(index), true)
  return bytes
}

/**
 * Writes the Office data-space streams used for one transformed OOXML package.
 * @param info - Agile encryption descriptor.
 * @param payload - Encrypted package with its length prefix.
 * @returns Complete CFB envelope.
 */
export function writeAgileContainer(info: Uint8Array, payload: Uint8Array): Uint8Array {
  // The data-space map associates the encrypted stream with a single standard Office transform.
  const versions = dwords(1, 1, 1)
  const mapEntry = concatBytes(dwords(1, 0), unicode(packageName), unicode(dataSpaceName))
  const transformId = unicode('{FF9A3F03-56EF-4613-BDD5-5A41C1D07246}')
  const transformHeader = concatBytes(dwords(8 + transformId.length, 1), transformId,
    unicode('Microsoft.Container.EncryptionTransform'), versions)
  const container = utils.cfb_new({ root: 'Root Entry' })
  utils.cfb_add(container, root + dataSpaces + 'Version', concatBytes(unicode('Microsoft.Container.DataSpaces'), versions))
  utils.cfb_add(container, root + dataSpaces + 'DataSpaceMap', concatBytes(dwords(8, 1, 4 + mapEntry.length), mapEntry))
  utils.cfb_add(container, root + dataSpaces + 'DataSpaceInfo/' + dataSpaceName, concatBytes(dwords(8, 1), unicode(transformName)))
  utils.cfb_add(container, root + dataSpaces + 'TransformInfo/' + transformName + '/\u0006Primary',
    concatBytes(transformHeader, dwords(0, 0, 0, 4)))
  utils.cfb_add(container, root + 'EncryptionInfo', info)
  utils.cfb_add(container, root + packageName, payload)
  return new Uint8Array(write(container, { fileType: 'cfb', type: 'buffer' }))
}
