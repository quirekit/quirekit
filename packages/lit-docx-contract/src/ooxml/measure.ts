/** ST_UniversalMeasure units (ISO/IEC 29500-1 §22.9.2.15) per inch. */
const unitsInInch: Readonly<Record<string, number>> = { mm: 25.4, cm: 2.54, in: 1, pt: 72, pc: 6, pi: 6 }

/**
 * Reads an OOXML measure: a number in the base unit (the Transitional schema allows decimals,
 * ISO/IEC 29500-4 ST_UnsignedDecimalNumber), or a universal measure converted to it; both round
 * to whole base units.
 * @param value - Lexical value or an already parsed number.
 * @param unitsPerInch - Base units per inch (1440 for twips, 144 for half-points).
 * @returns A finite integer in the base unit, or undefined when the value is unreadable.
 */
export function readOoxmlMeasure(value: unknown, unitsPerInch: number): number | undefined {
  if (typeof value === 'number') return Number.isSafeInteger(value) ? value : undefined
  if (typeof value !== 'string') return undefined
  const lexical = value.trim()
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/u.test(lexical)) {
    const measure = Math.round(Number(lexical))
    return Number.isSafeInteger(measure) ? measure : undefined
  }
  const match = /^([+-]?\d+(?:\.\d+)?)(mm|cm|in|pt|pc|pi)$/u.exec(lexical)
  if (!match) return undefined
  const measure = Math.round(Number(match[1]) * unitsPerInch / unitsInInch[match[2]!]!)
  return Number.isSafeInteger(measure) ? measure : undefined
}
