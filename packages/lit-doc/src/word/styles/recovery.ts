import type { DocReadDiagnostic } from '../../types'
import { noteFormattingLoss } from '../recovery'
import type { WordStyleRecord } from './types'

/** Paragraph style used when a damaged document has no readable Normal style. */
export const emptyNormalStyle: WordStyleRecord = {
  nameBytes: new Uint8Array(Array.from('Normal', character => [character.charCodeAt(0), 0]).flat()), metadataBytes: new Uint8Array(0),
  next: 0, builtinId: 0, propertySets: [], kind: 1, parent: 0xfff, paragraph: new Uint8Array(0), character: new Uint8Array(0),
}

/**
 * Removes links to missing definitions so readable styles stay usable around a damaged one.
 * @param styles - Independently readable source slots.
 * @param diagnostics - Best-effort conversion diagnostics.
 * @returns Slots with a Normal style and acyclic links between styles of one kind.
 */
export function repairStyleLinks(styles: readonly (WordStyleRecord | undefined)[],
  diagnostics: DocReadDiagnostic[]): readonly (WordStyleRecord | undefined)[] {
  const normal = styles[0]?.kind === 1 ? styles[0] : emptyNormalStyle
  const result = [normal, ...styles.slice(1)]
  /** @param style - Referring definition. @param slot - Referenced slot. @returns Whether both have the same kind; slot 10 may be implicit. */
  const links = (style: WordStyleRecord, slot: number) => result[slot]?.kind === style.kind || slot === 10 && style.kind === 2 && !result[slot]
  result.forEach((style, index) => {
    if (!style) return
    const parent = style.parent === 0xfff || links(style, style.parent) ? style.parent : 0xfff
    const next = style.kind !== 1 || style.next === 0xfff || links(style, style.next) ? style.next : 0xfff
    if (parent !== style.parent || next !== style.next) result[index] = { ...style, parent, next }
  })
  // A cycle is cut at its first member; later members then end at that style.
  result.forEach((style, index) => {
    const seen = new Set<number>()
    let slot = style?.parent ?? 0xfff
    while (slot !== 0xfff && slot !== index && !seen.has(slot)) { seen.add(slot); slot = result[slot]?.parent ?? 0xfff }
    if (style && slot === index) result[index] = { ...style, parent: 0xfff }
  })
  if (result.length !== styles.length || result.some((style, index) => style !== styles[index])) noteFormattingLoss(diagnostics, 'style links')
  return result
}
