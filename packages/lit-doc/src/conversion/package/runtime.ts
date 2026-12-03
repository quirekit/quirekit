import type { DocxConversionRuntime } from '../types'
import { resolveDocxPackageSourcePlan } from './identity'
import { materializeNewDocxPackagePlan } from './materialize'

/**
 * Creates a standalone, zero-commercial-dependency DOCX conversion runtime backed by `fflate`.
 *
 * @returns Standard `DocxConversionRuntime` suitable for `convertDocToDocx`.
 */
export function createDefaultDocxConversionRuntime(): DocxConversionRuntime {
  return Object.freeze({
    resolveDocxPackageSourcePlan,
    materializeNewDocxPackagePlan,
  })
}

/** Shared built-in DOCX conversion runtime used when callers omit an explicit runtime. */
export const defaultDocxConversionRuntime: DocxConversionRuntime = createDefaultDocxConversionRuntime()
