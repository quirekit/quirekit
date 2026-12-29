/** Physical placement packed into one piece descriptor. */
export interface PiecePlacement {
  /** Whether each character takes two bytes. */
  unicode: boolean
  /** WordDocument FC of the first character. */
  byteOffset: number
}

/**
 * Decodes the packed address of a piece descriptor.
 * @param encoded - Raw FcCompressed value.
 * @returns Character width and stream position.
 */
export function piecePlacement(encoded: number): PiecePlacement {
  const unicode = (encoded & 0x40000000) === 0
  const address = encoded & 0x3fffffff
  return { unicode, byteOffset: unicode ? address : address / 2 }
}

/**
 * Rebuilds text positions that break the order of their neighbours. The byte distance to the
 * preceding piece gives the position, and the following piece must independently agree with it.
 * @param boundaries - Stored CP boundaries, one more than the pieces.
 * @param encoded - Raw FcCompressed value of each piece.
 * @returns Boundaries with every provable position replaced, or the original array when none is.
 */
export function repairTextBoundaries(boundaries: readonly number[], encoded: readonly number[]): readonly number[] {
  const result = [...boundaries]
  let repaired = false
  for (let index = 1; index < encoded.length - 1; index++) {
    const before = result[index - 1]!, after = result[index + 1]!
    if (before < result[index]! && result[index]! < after || before >= after) continue
    const previous = piecePlacement(encoded[index - 1]!)
    const current = piecePlacement(encoded[index]!)
    const next = piecePlacement(encoded[index + 1]!)
    const candidate = before + (current.byteOffset - previous.byteOffset) / (previous.unicode ? 2 : 1)
    if (!Number.isInteger(candidate) || candidate <= before || candidate >= after
      || next.byteOffset - current.byteOffset !== (after - candidate) * (current.unicode ? 2 : 1)) continue
    result[index] = candidate
    repaired = true
  }
  return repaired ? result : boundaries
}

/**
 * Tells recovered text from binary data read at a wrong address. Word stores no other controls
 * than its own marks, and text has few broken surrogates; zeros are unwritten space and are ignored.
 * @param text - Text read through a damaged map.
 * @returns Whether at most one character in twenty is implausible.
 */
export function looksLikeText(text: string): boolean {
  let written = 0, odd = 0
  for (const character of text) {
    const code = character.codePointAt(0)!
    if (!code) continue
    written++
    if (code === 6 || code >= 0x0f && code <= 0x12 || code >= 0x16 && code <= 0x1d
      || code >= 0xd800 && code <= 0xdfff || code === 0xfffe || code === 0xffff) odd++
  }
  return odd * 20 <= written
}
