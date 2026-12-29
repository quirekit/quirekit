import { layoutCompoundDirectory } from './directory-tree'
import type { CompoundNode, CompoundStreamContent } from './types'

const free = 0xffffffff, end = 0xfffffffe, fatMarker = 0xfffffffd, difatMarker = 0xfffffffc
const sector = 512, miniature = 64, cutoff = 4096, perSector = sector / 4, headerFats = 109

/**
 * Writes one flat version 3 container, the form in which Word stores an embedded object.
 * @param streams - Root streams with unique names of at most 31 characters.
 * @param classId - Class of the object that owns the container.
 * @returns Complete container bytes.
 */
export function writeCompoundFile(streams: readonly CompoundStreamContent[], classId: Uint8Array): Uint8Array {
  return writeCompoundTree(streams, classId)
}

/**
 * Writes a version 3 container with nested storages, of any size the FAT can address.
 * @param members - Root members with names of at most 31 characters, unique within each storage.
 * @param classId - Class of the root storage.
 * @returns Complete container bytes.
 */
export function writeCompoundTree(members: readonly CompoundNode[], classId: Uint8Array): Uint8Array {
  const entries = layoutCompoundDirectory(members)
  const streams = entries.filter(entry => entry.bytes)
  const miniUnits = streams.reduce((sum, { bytes }) => sum + (bytes!.length < cutoff ? Math.ceil(bytes!.length / miniature) : 0), 0)
  const directoryCount = Math.ceil(entries.length * 128 / sector), miniFatCount = Math.ceil(miniUnits * 4 / sector)
  const miniCount = Math.ceil(miniUnits * miniature / sector)
  const content = directoryCount + miniFatCount + miniCount
    + streams.reduce((sum, { bytes }) => sum + (bytes!.length >= cutoff ? Math.ceil(bytes!.length / sector) : 0), 0)

  // Size the allocation tables: FAT sectors past the header's 109 slots are listed in DIFAT sectors,
  // and both kinds of table sector need FAT entries themselves.
  let fatCount = 1, difatCount = 0
  while (fatCount * perSector < fatCount + difatCount + content) {
    fatCount++
    difatCount = Math.ceil(Math.max(0, fatCount - headerFats) / (perSector - 1))
  }
  const tables = fatCount + difatCount
  const output = new Uint8Array((tables + content + 1) * sector), view = new DataView(output.buffer)
  const fat = new Uint32Array(fatCount * perSector).fill(free).fill(fatMarker, 0, fatCount).fill(difatMarker, fatCount, tables)
  let next = tables
  /** @param count - Sectors. @returns First sector of a chained run, or the end marker when empty. */
  const allocate = (count: number): number => {
    const start = next
    for (let index = 0; index < count; index++) fat[next++] = index + 1 === count ? end : next
    return count ? start : end
  }
  const directory = allocate(directoryCount), miniFat = allocate(miniFatCount), miniRoot = allocate(miniCount)

  // Header and the FAT sector list, continued through chained DIFAT sectors.
  output.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
  for (const [offset, value] of [[24, 0x3e], [26, 3], [28, 0xfffe], [30, 9], [32, 6]] as const) view.setUint16(offset, value, true)
  for (const [offset, value] of [[44, fatCount], [48, directory], [56, cutoff], [60, miniFat], [64, miniFatCount],
    [68, difatCount ? fatCount : end], [72, difatCount]] as const) view.setUint32(offset, value, true)
  for (let index = 0; index < headerFats; index++) view.setUint32(76 + index * 4, index < fatCount ? index : free, true)
  for (let table = 0; table < difatCount; table++) {
    const base = (fatCount + table + 1) * sector
    for (let slot = 0; slot < perSector - 1; slot++) {
      const id = headerFats + table * (perSector - 1) + slot
      view.setUint32(base + slot * 4, id < fatCount ? id : free, true)
    }
    view.setUint32(base + sector - 4, table + 1 < difatCount ? fatCount + table + 1 : end, true)
  }

  // Directory slots, then stream payloads in the mini stream or in their own sector runs.
  const base = (directory + 1) * sector
  for (let slot = 0; slot < directoryCount * 4; slot++) for (const field of [68, 72, 76]) view.setUint32(base + slot * 128 + field, free, true)
  let unit = 0
  const miniTable = new Uint32Array(miniFatCount * perSector).fill(free)
  for (const [slot, entry] of entries.entries()) {
    const offset = base + slot * 128, bytes = entry.bytes
    let start = 0, size = 0
    if (entry.type === 5) [start, size] = [miniUnits ? miniRoot : end, miniUnits * miniature]
    else if (bytes && bytes.length >= cutoff) {
      start = allocate(Math.ceil(bytes.length / sector))
      output.set(bytes, (start + 1) * sector)
      size = bytes.length
    } else if (bytes) {
      const count = Math.ceil(bytes.length / miniature)
      if (count) output.set(bytes, (miniRoot + 1) * sector + unit * miniature)
      start = count ? unit : end
      size = bytes.length
      for (let position = 0; position < count; position++) miniTable[unit++] = position + 1 === count ? end : unit
    }
    for (let index = 0; index < entry.name.length; index++) view.setUint16(offset + index * 2, entry.name.charCodeAt(index), true)
    view.setUint16(offset + 64, (entry.name.length + 1) * 2, true)
    output[offset + 66] = entry.type
    output[offset + 67] = entry.red ? 0 : 1
    for (const [field, value] of [[68, entry.left], [72, entry.right], [76, entry.child], [116, start], [120, size]] as const) {
      view.setUint32(offset + field, value, true)
    }
  }
  output.set(classId.subarray(0, 16), base + 80)
  fat.forEach((value, index) => view.setUint32(sector + index * 4, value, true))
  miniTable.forEach((value, index) => view.setUint32((miniFat + 1) * sector + index * 4, value, true))
  return output
}
