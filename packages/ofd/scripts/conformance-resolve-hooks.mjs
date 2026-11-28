/**
 * Resolves extensionless relative imports to TypeScript sources so Node's type
 * stripping can run the conformance checker directly from `src`.
 *
 * @param {string} specifier - Import specifier.
 * @param {object} context - Resolution context.
 * @param {Function} next - Next resolver in the chain.
 * @returns {Promise<object>} Resolution result.
 */
export async function resolve(specifier, context, next) {
  if (!/^\.\.?\//u.test(specifier) || /\.[cm]?[jt]s$/u.test(specifier)) {
    return next(specifier, context);
  }
  try {
    return await next(`${specifier}.ts`, context);
  } catch {
    return next(`${specifier}/index.ts`, context);
  }
}
