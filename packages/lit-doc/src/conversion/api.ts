import { requireDoc } from '../errors'
import { defaultDocxConversionRuntime } from './package'
import { createDocxSourcePlan } from './plan'
import type { DocConversionOptions, DocParseOptions, DocParseResult, DocToDocxResult, DocxConversionRuntime, DocxParseRuntime } from './types'

/**
 * Checks whether a value implements the `DocxConversionRuntime` interface.
 *
 * @param value - Candidate runtime or options object.
 * @returns True when both required runtime methods are functions.
 */
function isDocxConversionRuntime(value: unknown): value is DocxConversionRuntime {
  return typeof value === 'object' && value !== null
    && typeof (value as DocxConversionRuntime).resolveDocxPackageSourcePlan === 'function'
    && typeof (value as DocxConversionRuntime).materializeNewDocxPackagePlan === 'function'
}

/**
 * Resolves the optional runtime and options arguments for `convertDocToDocx`.
 *
 * @param runtimeOrOptions - Optional conversion options or host-injected DOCX runtime.
 * @param explicitOptions - Options supplied when the second argument is an explicit runtime.
 * @returns Concrete conversion runtime and options object.
 */
function resolveConversionArguments(
  runtimeOrOptions: DocxConversionRuntime | DocConversionOptions | undefined,
  explicitOptions: DocConversionOptions | undefined,
): { runtime: DocxConversionRuntime, options: DocConversionOptions } {
  if (explicitOptions !== undefined) {
    requireDoc(isDocxConversionRuntime(runtimeOrOptions), 'invalid-input', 'Expected a host-owned DOCX conversion runtime')
    return { runtime: runtimeOrOptions, options: explicitOptions }
  }
  if (runtimeOrOptions === undefined) return { runtime: defaultDocxConversionRuntime, options: {} }
  if (isDocxConversionRuntime(runtimeOrOptions)) return { runtime: runtimeOrOptions, options: {} }
  const isPartialRuntime = typeof runtimeOrOptions === 'object' && runtimeOrOptions !== null
    && ('resolveDocxPackageSourcePlan' in runtimeOrOptions || 'materializeNewDocxPackagePlan' in runtimeOrOptions)
  requireDoc(typeof runtimeOrOptions === 'object' && runtimeOrOptions !== null && !isPartialRuntime,
    'invalid-input', 'Expected a host-owned DOCX conversion runtime')
  return { runtime: defaultDocxConversionRuntime, options: runtimeOrOptions }
}

/**
 * Converts legacy `.doc` bytes into a standard `.docx` package using the built-in packager.
 *
 * @param input - Complete original binary Word bytes; caller storage is retained.
 * @param options - Source/output limits and explicit loss policy.
 * @returns Generated DOCX and the complete source projection report.
 */
export async function convertDocToDocx(input: Uint8Array, options?: DocConversionOptions): Promise<DocToDocxResult>
/**
 * Converts legacy `.doc` bytes through a caller-supplied OOXML runtime.
 *
 * @param input - Complete original binary Word bytes; caller storage is retained.
 * @param runtime - Host-owned central DOCX resolver and materializer.
 * @param options - Source/output limits and explicit loss policy.
 * @returns Generated DOCX and the complete source projection report.
 */
export async function convertDocToDocx(input: Uint8Array, runtime: DocxConversionRuntime, options?: DocConversionOptions): Promise<DocToDocxResult>
/**
 * Converts DOC into a standard DOCX package using either the built-in packager or a host-owned runtime.
 *
 * @param input - Complete original binary Word bytes; caller storage is retained.
 * @param runtimeOrOptions - Conversion options, or an explicit host-owned DOCX conversion runtime.
 * @param options - Source/output limits and explicit loss policy when a runtime is provided.
 * @returns Generated DOCX and the complete source projection report.
 */
export async function convertDocToDocx(
  input: Uint8Array,
  runtimeOrOptions?: DocxConversionRuntime | DocConversionOptions,
  options?: DocConversionOptions,
): Promise<DocToDocxResult> {
  const resolved = resolveConversionArguments(runtimeOrOptions, options)
  const { plan, report } = createDocxSourcePlan(input, resolved.options)
  const docx = await resolved.runtime.materializeNewDocxPackagePlan(resolved.runtime.resolveDocxPackageSourcePlan(plan))
  requireDoc(docx instanceof Uint8Array, 'invalid-input', 'DOCX runtime returned invalid package bytes')
  return { docx, report }
}

/**
 * Parses DOC through the same typed OOXML route and the existing LitAST codec.
 *
 * @param input - Complete original binary Word bytes.
 * @param runtime - Host-owned DOCX compiler and parser, with its own license policy.
 * @param options - Conversion policy plus existing parser options.
 * @returns LitAST, parser warnings and the separate source conversion report.
 */
export async function parseDoc(input: Uint8Array, runtime: DocxParseRuntime, options: DocParseOptions = {}): Promise<DocParseResult> {
  requireDoc(runtime && typeof runtime.parseDocx === 'function', 'invalid-input', 'Expected the host DOCX parser')
  const { docx, report } = await convertDocToDocx(input, runtime, options)
  const parsed = await runtime.parseDocx(docx, options.parseOptions)
  return { ...parsed, report }
}
