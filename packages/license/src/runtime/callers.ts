import type { QuireKitProduct } from "../types";

/** Running operations per product line, shared by every copy of this package on the page. */
const callersKey = Symbol.for("quirekit.license.callers.v1");

/**
 * Returns the page-wide running-operation counts, creating them once.
 * @returns Shared counts keyed by product line.
 */
function running(): Map<QuireKitProduct, number> {
  const scope = globalThis as unknown as Record<symbol, Map<QuireKitProduct, number> | undefined>;
  return scope[callersKey] ??= new Map();
}

/**
 * Runs one operation of a product line, so checks made while it runs, including those inside the
 * components it uses, also accept that product line's key for the components it uses internally.
 * Product packages wrap their own conversions with it; it never covers a product the key lacks.
 * @param product - Product line performing the operation.
 * @param task - The operation.
 * @returns The operation's result.
 */
export async function runAsQuireKitProduct<T>(product: QuireKitProduct, task: () => T | PromiseLike<T>): Promise<Awaited<T>> {
  const counts = running();
  counts.set(product, (counts.get(product) ?? 0) + 1);
  try {
    return await task();
  } finally {
    const left = (counts.get(product) ?? 1) - 1;
    if (left > 0) counts.set(product, left);
    else counts.delete(product);
  }
}

/**
 * Lists the product lines with an operation running on the page.
 * @returns Product lines in a stable order, so they can be part of a cache key.
 */
export function runningQuireKitCallers(): readonly QuireKitProduct[] {
  return [...running().keys()].sort();
}
