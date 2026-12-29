import { directoryNameKey } from './directory'
import type { CompoundNode, CompoundWriteEntry } from './types'

const noStream = 0xffffffff

/** @param a - Member. @param b - Member. @returns Directory order: shorter names first, then uppercase code units. */
function compareMembers(a: CompoundNode, b: CompoundNode): number {
  const left = directoryNameKey(a.name), right = directoryNameKey(b.name)
  return left.length - right.length || (left < right ? -1 : left > right ? 1 : 0)
}

/**
 * Links sorted siblings into a balanced tree colored as a valid red-black tree.
 * Midpoint splits leave every empty child within one level of the deepest node,
 * so coloring only the deepest level red gives every path the same black count.
 * @param entries - Slots being written; siblings occupy `first` onward.
 * @param first - Slot of the first sibling.
 * @param low - First sibling index of this subtree.
 * @param high - Index after the last sibling of this subtree.
 * @param depth - Depth of this subtree's root.
 * @param deepest - Depth of the deepest sibling.
 * @returns Slot of the subtree's root, or the no-stream marker when empty.
 */
function link(entries: CompoundWriteEntry[], first: number, low: number, high: number, depth: number, deepest: number): number {
  if (low >= high) return noStream
  const middle = (low + high) >> 1, entry = entries[first + middle]!
  entry.left = link(entries, first, low, middle, depth + 1, deepest)
  entry.right = link(entries, first, middle + 1, high, depth + 1, deepest)
  entry.red = depth > 0 && depth === deepest
  return first + middle
}

/**
 * Assigns directory slots to a member tree: the root first, then each storage's members together.
 * @param members - Root members with names of at most 31 characters, unique within each storage.
 * @returns Slots in write order with their tree links.
 */
export function layoutCompoundDirectory(members: readonly CompoundNode[]): CompoundWriteEntry[] {
  const entries: CompoundWriteEntry[] = [{ name: 'Root Entry', type: 5, left: noStream, right: noStream, child: noStream, red: false }]
  const pending = [{ slot: 0, members }]
  for (let index = 0; index < pending.length; index++) {
    const { slot, members: siblings } = pending[index]!
    const sorted = [...siblings].sort(compareMembers), first = entries.length
    for (const member of sorted) {
      entries.push({ name: member.name, type: 'bytes' in member ? 2 : 1, ...('bytes' in member ? { bytes: member.bytes } : {}),
        left: noStream, right: noStream, child: noStream, red: false })
    }
    entries[slot]!.child = link(entries, first, 0, sorted.length, 0, sorted.length ? Math.floor(Math.log2(sorted.length)) : 0)
    sorted.forEach((member, offset) => { if ('members' in member) pending.push({ slot: first + offset, members: member.members }) })
  }
  return entries
}
