/** Projected result held only while a frame still references it. */
export interface QuireHeldProjection<Result extends object> {
  /** @returns The result, or undefined once no frame references it. */
  deref(): Result | undefined;
}

/**
 * Holds a projected copy for reuse without owning it.
 *
 * Projection caches are keyed by source objects that live as long as the
 * document, so a strong value would keep a copy of every page ever shown.
 * The current and previous frames reference the pages they draw, which keeps
 * those copies reusable; copies of pages that left the window are collected.
 * Engines without `WeakRef` keep the result strongly.
 *
 * @param result - Projected copy owned by the caller's frame.
 * @returns Weak holder of the copy.
 */
export function holdQuireProjection<Result extends object>(result: Result): QuireHeldProjection<Result> {
  return typeof WeakRef === "undefined" ? { deref: () => result } : new WeakRef(result);
}
