import { DocReadError } from '../errors'
import type { DocReadDiagnostic } from '../types'

/**
 * Reports one unreadable formatting source once, however many records depend on it.
 * @param diagnostics - Best-effort conversion diagnostics.
 * @param part - Plain name of the unreadable source.
 * @param reason - Optional reader message.
 */
export function noteFormattingLoss(diagnostics: DocReadDiagnostic[], part: string, reason?: string): void {
  const prefix = `Damaged ${part} were replaced with their defaults`
  if (diagnostics.some(item => item.code === 'formatting-partly-lost' && item.message.startsWith(prefix))) return
  diagnostics.push({ code: 'formatting-partly-lost', message: `${prefix}; the text and other formatting are retained.${reason ? ` ${reason}.` : ''}` })
}

/**
 * Isolates damage in one optional source. Resource ceilings always remain errors.
 * @param diagnostics - Enables the fallback under best-effort conversion; absent for strict readers.
 * @param part - Plain name of the source being read.
 * @param read - Complete validated reader.
 * @param fallback - Default for a damaged source.
 * @returns The source value, or its default after reporting the loss.
 */
export function readOrDefault<Value>(diagnostics: DocReadDiagnostic[] | undefined, part: string,
  read: () => Value, fallback: () => Value): Value {
  try { return read() } catch (error) {
    if (!diagnostics || !(error instanceof DocReadError) || error.code === 'limit-exceeded') throw error
    noteFormattingLoss(diagnostics, part, error.message)
    return fallback()
  }
}
