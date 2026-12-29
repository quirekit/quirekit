import { requireDoc } from '../../errors'
import type { DocReadErrorCode } from '../../types'
import type { NumberingRecovery } from './types'

/**
 * Admits one numbering field, or lets best-effort conversion replace only that field.
 * @param condition - Whether the source field has an admitted value.
 * @param recovery - Loss sink of best-effort conversion; absent for strict reading.
 * @param code - Refusal reported by strict reading.
 * @param message - Located reason shared by the refusal and the loss report.
 * @returns Whether the source value can be used; strict reading throws instead of returning false.
 */
export function admitNumbering(condition: unknown, recovery: NumberingRecovery | undefined, code: DocReadErrorCode, message: string): boolean {
  if (condition) return true
  if (!recovery) requireDoc(false, code, message)
  recovery?.(message)
  return false
}
