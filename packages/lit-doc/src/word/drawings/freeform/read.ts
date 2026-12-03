import { ByteView } from '../../../binary/bytes'
import { requireDoc } from '../../../errors'
import type { OfficeArtEffectiveProperties } from '../../office-art/types'
import type { FreeformCommand, FreeformPath, FreeformSubpath } from './types'
import { joinFreeformSubpaths, pathCommandLimit } from './join'

/** Escape codes that only steer interactive editing and consume no vertices. */
const editingEscapes = new Set([0, 12, 13, 14, 15, 16, 17, 18, 19, 20])

/** @param bytes - Complex IMsoArray data including its six-byte header. @param point - Whether the elements are points. @returns Element values, two per point. */
function readArray(bytes: Uint8Array, point: boolean): number[] {
  const view = new ByteView(bytes, 'invalid-drawing-data')
  const count = view.u16(0), size = view.u16(4)
  // 0xFFF0 marks points stored as two 16-bit coordinates.
  const element = size === 0xfff0 ? 4 : size
  requireDoc(point ? element === 4 || element === 8 : element === 2, 'unsupported-picture', 'Freeform array element size is outside the supported encodings')
  requireDoc(6 + count * element <= bytes.length, 'invalid-drawing-data', 'Freeform array is truncated')
  const values: number[] = []
  for (let index = 0; index < count; index++) {
    const offset = 6 + index * element
    if (!point) values.push(view.u16(offset))
    else if (element === 4) values.push(view.u16(offset) << 16 >> 16, view.u16(offset + 2) << 16 >> 16)
    else values.push(view.u32(offset) | 0, view.u32(offset + 4) | 0)
  }
  return values
}

/**
 * Reads the vertex and segment arrays of a legacy freeform shape.
 * @param properties - Effective shape properties.
 * @returns Path in the shape's geometry coordinate space, or undefined when the shape has no vertices.
 */
export function readFreeformPath(properties: OfficeArtEffectiveProperties): FreeformPath | undefined {
  const vertices = properties.property(325)?.complex
  if (!vertices) return undefined
  const left = properties.scalar(320, 0), top = properties.scalar(321, 0)
  const right = properties.scalar(322, 21600), bottom = properties.scalar(323, 21600)
  const coordinates = readArray(vertices, true), pointCount = coordinates.length / 2
  const segmentBytes = properties.property(326)?.complex
  const mode = properties.scalar(324, 1)
  requireDoc(segmentBytes || mode <= 3, 'unsupported-picture', 'A complex freeform needs its segment information')
  // Without segment information the path kind describes one subpath through every vertex.
  const segments = segmentBytes ? readArray(segmentBytes, false)
    : [0x4000, ...(mode >= 2 ? [0x2000 | (pointCount - 1) / 3] : [pointCount - 1]), ...(mode % 2 ? [0x6001] : []), 0x8000]
  let next = 0
  const take = (): readonly [number, number] => {
    requireDoc(next < pointCount, 'invalid-drawing-data', 'Freeform segments consume more vertices than stored')
    const point = [coordinates[next * 2]! - left, coordinates[next * 2 + 1]! - top] as const
    next++
    return point
  }
  const subpaths: FreeformSubpath[] = []
  let current: FreeformSubpath | undefined
  const open = (): FreeformSubpath => current ??= (() => { const value = { commands: [] as FreeformCommand[], fill: true, stroke: true }; subpaths.push(value); return value })()
  for (const segment of segments) {
    const type = segment >>> 13, count = segment & 0x1fff
    if (type === 4) break
    if (type === 2) { current = undefined; open().commands.push({ kind: 'move', point: take() }); continue }
    if (type === 3) { for (let index = 0; index < Math.max(1, count); index++) open().commands.push({ kind: 'close' }); continue }
    if (type === 0) { for (let index = 0; index < Math.max(1, count); index++) open().commands.push({ kind: 'line', point: take() }); continue }
    if (type === 1) { for (let index = 0; index < Math.max(1, count); index++) open().commands.push({ kind: 'curve', points: [take(), take(), take()] }); continue }
    requireDoc(type === 5, 'unsupported-picture', `Freeform segment type ${type} is outside the supported path vocabulary`)
    const escape = segment >>> 8 & 31, consumed = segment & 0xff
    if (escape === 10) open().fill = false
    else if (escape === 11) open().stroke = false
    else requireDoc(editingEscapes.has(escape) && consumed === 0, 'unsupported-picture', `Freeform escape ${escape} draws geometry outside the supported path vocabulary`)
  }
  requireDoc(subpaths.length > 0 && subpaths.every(path => path.commands[0]?.kind === 'move'), 'invalid-drawing-data', 'Freeform path does not start with a move')
  // The shared shape model bounds one path's commands and a shape's path count.
  requireDoc(subpaths.every(path => path.commands.length <= pathCommandLimit) && joinFreeformSubpaths(subpaths).paths.length <= 256,
    'unsupported-picture', 'Freeform exceeds the shared custom-geometry path bounds')
  // A zero-extent axis (a straight line) still needs a positive coordinate space.
  return { width: Math.max(1, right - left), height: Math.max(1, bottom - top), subpaths }
}
