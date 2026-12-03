import type { DocReadDiagnostic } from '../../types'
import type { PropertyReader } from '../properties/types'
import type { WordStyleRecord } from './types'

/**
 * Consumes a redundant leading character-style selection only when the style already
 * inherits the empty built-in Default Paragraph Font. Direct runs still select styles normally.
 * @param styles - Validated source slots with the original UPX bytes.
 * @param reader - Shared operation budget for this conversion.
 * @param diagnostics - Destination for the compatibility decision.
 * @returns Style definitions whose character overrides start after the redundant selection.
 */
export function resolveDefaultCharacterParent(styles: readonly (WordStyleRecord | undefined)[], reader: PropertyReader,
  diagnostics: DocReadDiagnostic[]): readonly (WordStyleRecord | undefined)[] {
  const parent = styles[10]
  if (parent?.kind !== 2 || parent.builtinId !== 65 || parent.parent !== 0xfff || parent.character.length) return styles

  let count = 0
  const resolved = styles.map(style => {
    if (style?.kind !== 2 || style.parent !== 10) return style
    const bytes = style.character
    if (bytes[0] !== 0x30 || bytes[1] !== 0x4a || bytes[2] !== 10 || bytes[3] !== 0) return style
    reader.consume(1)
    count++
    return { ...style, character: bytes.subarray(4) }
  })
  if (count) diagnostics.push({ code: 'redundant-default-character-parent',
    message: `${count} character style(s) repeat their empty built-in parent before their own overrides; the original inheritance and subsequent formatting are retained.` })
  return resolved
}
