import { QuireMediaAssetValidationError } from "./errors";
import { areQuireMediaReferencesEqual } from "./references";
import type {
  QuireMediaAssetResolver,
  QuireMediaReference,
  QuireResolvedMediaAsset
} from "./types";

/** Ordered resolver composition that preserves explicit acquisition policy. */
class QuireMediaResolverChain implements QuireMediaAssetResolver {
  readonly #resolvers: readonly QuireMediaAssetResolver[];

  /**
   * Captures one stable resolver order.
   *
   * @param resolvers - Host-authorized resolvers from highest to lowest priority.
   */
  constructor(resolvers: readonly QuireMediaAssetResolver[]) {
    this.#resolvers = [...resolvers];
  }

  /**
   * Resolves through the first resolver that can satisfy the reference.
   *
   * The result stays synchronous while every consulted resolver answers synchronously, so synchronous consumers such
   * as clipboard copy can read repository media; failures are always reported as a rejected promise.
   *
   * @param reference - Stable media identity requested by a consumer.
   * @returns A defensive resolved asset, or undefined when every resolver misses.
   */
  resolve(
    reference: QuireMediaReference
  ): QuireResolvedMediaAsset | undefined | Promise<QuireResolvedMediaAsset | undefined> {
    return this.#resolveFrom(reference, 0);
  }

  /**
   * @param reference - Requested media identity.
   * @param first - Index of the first resolver still to consult.
   * @returns Resolved asset, undefined, or a promise once a resolver answers asynchronously.
   */
  #resolveFrom(
    reference: QuireMediaReference,
    first: number
  ): QuireResolvedMediaAsset | undefined | Promise<QuireResolvedMediaAsset | undefined> {
    try {
      for (let index = first; index < this.#resolvers.length; index += 1) {
        const result = this.#resolvers[index]!.resolve(reference);
        if (result instanceof Promise) {
          return result.then(value => value === undefined
            ? this.#resolveFrom(reference, index + 1)
            : copyResolvedAsset(reference, value));
        }
        if (result !== undefined) return copyResolvedAsset(reference, result);
      }
      return undefined;
    } catch (error) {
      return Promise.reject(error);
    }
  }
}

/**
 * Validates and defensively copies one resolver result.
 *
 * @param reference - Requested media identity.
 * @param result - Asset a resolver returned.
 * @returns Copy that cannot alias the resolver's bytes.
 */
function copyResolvedAsset(
  reference: QuireMediaReference,
  result: QuireResolvedMediaAsset
): QuireResolvedMediaAsset {
  if (!areQuireMediaReferencesEqual(reference, result.reference)) {
    throw new QuireMediaAssetValidationError(
      "reference-mismatch",
      "A media resolver returned an asset for a different reference."
    );
  }
  return {
    ...result,
    reference: { ...result.reference },
    bytes: result.bytes.slice(),
    ...(result.intrinsicSize === undefined
      ? {}
      : { intrinsicSize: { ...result.intrinsicSize } })
  };
}

/**
 * Creates an ordered resolver composition, synchronous while its resolvers are.
 *
 * @param resolvers - Host-authorized resolvers from highest to lowest priority.
 * @returns One resolver that stops at the first explicit resolution.
 */
export function createQuireMediaResolverChain(
  resolvers: readonly QuireMediaAssetResolver[]
): QuireMediaAssetResolver {
  return new QuireMediaResolverChain(resolvers);
}
