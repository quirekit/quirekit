/** Object that can expose a position-independent layout signature. */
export interface QuireLayoutSignatureCarrier {
  /** Optional position-independent layout signature. */
  readonly layoutSignature?: string | undefined;
}

/** Lazily computed layout-signature metadata. */
interface QuireLazyLayoutSignatureEntry {
  /** Computes the signature on first read; dropped afterwards, since it may hold the fragments it signs. */
  compute: (() => string | undefined) | undefined;
  /** Whether the signature has been computed. */
  materialized: boolean;
  /** Cached signature value after materialization. */
  value: string | undefined;
}

const lazyLayoutSignatureEntries = new WeakMap<object, QuireLazyLayoutSignatureEntry>();

/**
 * One getter shared by every lazy signature. A per-object closure, or turning an
 * existing data property into an accessor, moves V8 objects to dictionary mode.
 */
const lazyLayoutSignatureDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: true,
  get: readLazyQuireLayoutSignature
};

/**
 * Computes a lazy signature on first read.
 *
 * @param this - Object that owns the accessor.
 * @returns Its signature.
 */
function readLazyQuireLayoutSignature(this: object): string | undefined {
  const entry = lazyLayoutSignatureEntries.get(this);
  if (entry === undefined) return undefined;
  if (!entry.materialized) {
    entry.value = entry.compute?.();
    entry.materialized = true;
    entry.compute = undefined;
  }
  return entry.value;
}

/**
 * Defines a lazy `layoutSignature` getter on an object.
 *
 * Define it on an object that does not yet own `layoutSignature` to keep the
 * object in V8's fast property mode.
 *
 * @param target - Object that should expose the lazy signature.
 * @param compute - Callback that computes the signature on first read.
 * @returns The same target object for fluent construction.
 */
export function defineQuireLazyLayoutSignature<Target extends object>(
  target: Target,
  compute: () => string | undefined
): Target {
  lazyLayoutSignatureEntries.set(target, { compute, materialized: false, value: undefined });
  Object.defineProperty(target, "layoutSignature", lazyLayoutSignatureDescriptor);
  return target;
}

/**
 * Forwards a layout signature without forcing lazy materialization.
 *
 * @param target - Object receiving the signature property.
 * @param source - Object that may already expose a signature.
 * @returns The same target object for fluent construction.
 */
export function forwardQuireLayoutSignature<
  Target extends object,
  Source extends QuireLayoutSignatureCarrier
>(target: Target, source: Source): Target {
  const descriptor = Object.getOwnPropertyDescriptor(source, "layoutSignature");

  if (descriptor === undefined) {
    return target;
  }

  const lazyEntry = lazyLayoutSignatureEntries.get(source);
  if (lazyEntry !== undefined) {
    return defineQuireLazyLayoutSignature(target, () => source.layoutSignature);
  }

  if ("value" in descriptor && descriptor.value !== undefined) {
    Object.defineProperty(target, "layoutSignature", {
      enumerable: true,
      configurable: true,
      value: descriptor.value
    });
  }

  return target;
}

/**
 * Reads a layout signature only after it has been materialized.
 *
 * @param source - Object that may carry a lazy or eager signature.
 * @returns Materialized signature, or undefined when reading would compute it.
 */
export function readMaterializedQuireLayoutSignature(
  source: QuireLayoutSignatureCarrier
): string | undefined {
  const entry = lazyLayoutSignatureEntries.get(source);

  if (entry !== undefined && !entry.materialized) {
    return undefined;
  }

  return source.layoutSignature;
}

/**
 * Compresses a long layout signature to a short digest with the same equality.
 *
 * Signatures are only compared, never parsed, so a retained cache key needs no more than the
 * length and two independently seeded 53-bit hashes; the full text is released after hashing.
 *
 * @param signature - Full signature text.
 * @returns Digest of 20 to 30 characters.
 */
export function digestQuireLayoutSignature(signature: string): string {
  return `${signature.length.toString(36)}-${hash53(signature, 0x2b7e1516)}${hash53(signature, 0x5851f42d)}`;
}

/**
 * @param text - Signature text.
 * @param seed - Hash seed.
 * @returns 53-bit hash as 11 base-36 digits.
 */
function hash53(text: string, seed: number): string {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, "0");
}
