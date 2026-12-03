import { DocReadError, requireDoc } from '../../errors'
import { convertDocToDocx, parseDoc } from '../../conversion/api'
import { DocConversionError } from '../../conversion/errors'
import type { DocxConversionRuntime, DocxParseRuntime } from '../../conversion/types'
import type { ConversionWorkerScope } from './types'

/**
 * Installs full conversion in a dedicated worker, optionally with a statically bundled runtime.
 *
 * When no runtime or module URL is supplied, `convert-docx` runs out-of-the-box using the built-in packager.
 *
 * @param scope - Exclusively owned worker port.
 * @param runtime - Optional host-owned statically imported DOCX runtime.
 */
export function installDocConversionWorker(
  scope: ConversionWorkerScope,
  runtime?: DocxConversionRuntime | DocxParseRuntime,
): void {
  let used = false
  scope.onmessage = async event => {
    try {
      const request = event.data
      requireDoc(!used && request?.version === 1 && (request.type === 'convert-docx' || request.type === 'parse-doc'), 'invalid-input', 'Invalid or reused DOC conversion worker request')
      used = true
      const hasModuleUrl = typeof request.runtimeModuleUrl === 'string' && request.runtimeModuleUrl.length > 0
      if (request.type === 'parse-doc') {
        requireDoc(runtime || hasModuleUrl, 'invalid-input', 'Missing host DOCX runtime module')
        const implementation = (runtime ?? await import(/* @vite-ignore */ request.runtimeModuleUrl!)) as DocxParseRuntime
        const result = await parseDoc(request.input, implementation, request.options)
        scope.postMessage({ version: 1, type: 'result', operation: request.type, result }, [])
        return
      }
      const implementation = runtime
        ?? (hasModuleUrl ? await import(/* @vite-ignore */ request.runtimeModuleUrl!) as DocxConversionRuntime : undefined)
      const result = implementation
        ? await convertDocToDocx(request.input, implementation, request.options)
        : await convertDocToDocx(request.input, request.options)
      scope.postMessage({ version: 1, type: 'result', operation: request.type, result }, result.docx.buffer instanceof ArrayBuffer ? [result.docx.buffer] : [])
    } catch (error) {
      scope.postMessage({ version: 1, type: 'error', code: error instanceof DocConversionError ? error.code : error instanceof DocReadError ? error.code : 'worker-failed',
        message: error instanceof Error ? error.message : 'DOC conversion failed', ...(error instanceof DocConversionError ? { report: error.report } : {}) })
    }
  }
}
