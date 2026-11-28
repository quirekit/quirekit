import type { QuireLayoutSnapshotOptions } from "../../types";
import type { SectionLayoutProduct } from "../sections/types";
import type { QuirePaginationTextDerivation, QuirePaginationTextMemory } from "./types";
import type { QuirePaginationTextDiagnostic } from "../../../layout/engine/types";

/** @param product - Accepted source product. @param diagnostics - Observable failures that preserve source results. @param values - Text accepted from the same page facts. @returns Product whose every viewport projection carries the same pagination facts. */
function withPaginationFacts(product: SectionLayoutProduct, diagnostics: readonly QuirePaginationTextDiagnostic[], values?: ReadonlyMap<string, string>): SectionLayoutProduct {
  const positions = new Map((product.paginationTextSources ?? []).flatMap(source => source.sourceDocument.anchors).flatMap(anchor => values?.has(anchor.sourceAnchorId) ? [[anchor.position.pos, values.get(anchor.sourceAnchorId)!] as const] : []));
  const facts = { ...(diagnostics.length ? { paginationTextDiagnostics: diagnostics } : {}), ...(positions.size ? { paginationTextValues: positions } : {}) };
  if (!diagnostics.length && !positions.size) return product;
  /** @param options - Current viewport. @returns Accepted geometry with invariant pagination facts. */
  const projectDocument = (options: QuireLayoutSnapshotOptions) => {
    const projected = product.projectDocument(options);
    return { ...projected, ...facts, ...(diagnostics.length ? { paginationTextDiagnostics: [...diagnostics, ...projected.paginationTextDiagnostics ?? []] } : {}) };
  };
  return { ...product, document: { ...product.document, ...facts }, projectDocument };
}

/** Outcome of one fixed-point iteration over candidate text. */
interface PaginationTextIteration {
  /** Self-consistent product, or the starting product with bounded-failure diagnostics. */
  readonly product: SectionLayoutProduct;
  /** Text the product displays, when the iteration converged on candidate text. */
  readonly values: ReadonlyMap<string, string> | undefined;
  /** Whether the displayed text matches the pages it produced. */
  readonly converged: boolean;
}

/**
 * Iterates candidate text until the displayed text matches the pages it produces.
 * @param compile - Whole-flow measurement and pagination for a candidate text map.
 * @param derive - Complete accepted page facts to next text.
 * @param start - Text of the first compile; absent starts from the stored text.
 * @returns Converged product, or the starting product with a bounded-failure diagnostic.
 */
function iterate(compile: (values?: ReadonlyMap<string, string>) => SectionLayoutProduct, derive: (product: SectionLayoutProduct) => QuirePaginationTextDerivation,
  start?: ReadonlyMap<string, string>): PaginationTextIteration {
  let product = compile(start);
  const fallback = product, seen = new Set<string>();
  let previousValues: ReadonlyMap<string, string> = start ?? new Map();
  for (let pass = 0; pass < 8; pass++) {
    const next = derive(product);
    const removed = [...previousValues.keys()].some(key => !next.values.has(key));
    if (!next.changed && !removed) return { product: withPaginationFacts(product, next.diagnostics, next.values), values: pass > 0 || start ? next.values : undefined, converged: true };
    const signature = JSON.stringify([...next.values]), cycle = seen.has(signature);
    if (cycle || pass === 7) {
      const code = cycle ? "pagination-text-cycle" : "pagination-text-limit";
      return { converged: false, values: undefined, product: withPaginationFacts(fallback, [...next.diagnostics, ...[...next.values.keys()].map(sourceAnchorId => ({ sourceAnchorId, code,
        message: "Pagination-dependent text did not converge within the admitted bound; original stored text and its measured geometry are retained." } as const))]) };
    }
    seen.add(signature);
    // A changed string invalidates shaping, table height and page cuts together.
    // No viewport projection or collaborative source write enters this loop.
    product = compile(next.values);
    previousValues = next.values;
  }
  return { product: fallback, values: undefined, converged: false };
}

/**
 * Finds text and geometry that agree with each other.
 *
 * A lane that remembers the text of its previous compile starts from it: text
 * that still matches the pages it produces needs one compile instead of a
 * stored-text compile followed by candidate compiles. When that start does not
 * converge, the stored-text iteration decides, including its diagnostics.
 *
 * @param compile - Whole-flow measurement and pagination for a candidate text map.
 * @param derive - Complete accepted page facts to next text.
 * @param memory - Text of the lane's previous compile, updated with this compile's text.
 * @returns Self-consistent source/geometry, or the original cache layout with a bounded-failure diagnostic.
 */
export function convergeQuirePaginationText(compile: (values?: ReadonlyMap<string, string>) => SectionLayoutProduct, derive: (product: SectionLayoutProduct) => QuirePaginationTextDerivation,
  memory?: QuirePaginationTextMemory): SectionLayoutProduct {
  const remembered = memory?.values;
  if (memory) memory.values = undefined;
  const seeded = remembered === undefined ? undefined : iterate(compile, derive, remembered);
  const settled = seeded?.converged ? seeded : iterate(compile, derive);
  if (memory) memory.values = settled.values?.size ? settled.values : undefined;
  return settled.product;
}
