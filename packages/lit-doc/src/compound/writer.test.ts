import { describe, expect, it } from 'vitest'
import { resolveLimits } from '../binary/limits'
import { readCompoundStream } from './index'
import { openCompoundFile } from './reader'
import { writeCompoundFile, writeCompoundTree } from './writer'

describe('compound file writer', () => {
  it('stores streams of every size class with the object class', () => {
    const sizes = { '\u0001CompObj': 114, 'Equation Native': 70, Empty: 0, Exact: 4096, Large: 70000, Mini: 4095 }
    const streams = Object.entries(sizes).map(([name, size]) => ({ name, bytes: Uint8Array.from({ length: size }, (_, index) => (index * 7 + size) & 255) }))
    const classId = Uint8Array.from({ length: 16 }, (_, index) => index + 1)
    const file = openCompoundFile(writeCompoundFile(streams, classId), resolveLimits({}))
    for (const { name, bytes } of streams) expect(file.readRootStream(name)).toEqual(bytes)
    expect(file.readStorage([])?.classId).toEqual(classId)
    expect(file.diagnostics).toEqual([])
  })

  it('answers a missing stream and damaged data without throwing', () => {
    const bytes = writeCompoundFile([{ name: 'Data', bytes: new Uint8Array([1]) }], new Uint8Array(16))
    expect(readCompoundStream(bytes, 'DATA')).toEqual(new Uint8Array([1]))
    expect(readCompoundStream(bytes, 'Other')).toBeUndefined()
    expect(readCompoundStream(bytes.subarray(0, 600), 'Data')).toBeUndefined()
    expect(readCompoundStream(new Uint8Array(20), 'Data')).toBeUndefined()
  })
})

/** @param bytes - Container written by this writer, whose directory sectors are contiguous. @param slot - Directory slot. @returns Color, left, right and child links. */
function directorySlot(bytes: Uint8Array, slot: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset), offset = (view.getUint32(48, true) + 1) * 512 + slot * 128
  return { red: bytes[offset + 67] === 0, left: view.getUint32(offset + 68, true), right: view.getUint32(offset + 72, true), child: view.getUint32(offset + 76, true) }
}

/** @param bytes - Container. @param slot - Subtree root. @param parentRed - Whether the parent is red. @returns Black nodes on every path below, after checking the red-black rules. */
function blackHeight(bytes: Uint8Array, slot: number, parentRed = false): number {
  if (slot === 0xffffffff) return 0
  const entry = directorySlot(bytes, slot)
  expect(parentRed && entry.red).toBe(false)
  const left = blackHeight(bytes, entry.left, entry.red), right = blackHeight(bytes, entry.right, entry.red)
  expect(left).toBe(right)
  if (entry.child !== 0xffffffff) expect(directorySlot(bytes, entry.child).red).toBe(false)
  return left + (entry.red ? 0 : 1)
}

describe('compound file tree writer', () => {
  it('keeps every storage a red-black tree and reads back nested and DIFAT-addressed streams', () => {
    const large = new Uint8Array(8 * 1024 * 1024)
    for (let index = 0; index < large.length; index++) large[index] = index & 255
    const many = Array.from({ length: 11 }, (_, index) => ({ name: `Stream${index}`, bytes: new Uint8Array([index]) }))
    const bytes = writeCompoundTree([
      { name: 'Outer', members: [...many, { name: 'Inner', members: [{ name: 'Leaf', bytes: new Uint8Array([9, 9]) }] }] },
      { name: 'Large', bytes: large },
    ], new Uint8Array(16))
    expect(new DataView(bytes.buffer).getUint32(72, true)).toBe(1)
    const file = openCompoundFile(bytes, resolveLimits({}))
    expect(Buffer.from(file.readRootStream('Large')!).equals(large)).toBe(true)
    expect(file.readStorage(['Outer'])?.streams).toHaveLength(11)
    expect(file.readStorage(['Outer', 'Inner'])?.streams).toEqual([{ name: 'Leaf', bytes: new Uint8Array([9, 9]) }])
    expect(file.diagnostics).toEqual([])
    for (let slot = 0; slot < 16; slot++) {
      const { child } = directorySlot(bytes, slot)
      if (child !== 0xffffffff) blackHeight(bytes, child)
    }
  })
})
