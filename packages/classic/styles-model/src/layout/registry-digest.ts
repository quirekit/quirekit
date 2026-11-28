const digests = new WeakMap<object, string>();

/**
 * Content digest of a style registry, for layout cache keys.
 *
 * Equal content yields equal digests across objects, so caches still hit after a
 * reload or undo; each registry object is serialized only once. The digest joins
 * the JSON length with two independently seeded 53-bit hashes.
 *
 * @param registry - Immutable registry object, or undefined when the document declares none.
 * @returns Short stable digest.
 */
export function digestWordStyleRegistry(registry: object | undefined): string {
  if (registry === undefined) return "none";
  const cached = digests.get(registry);
  if (cached !== undefined) return cached;
  const digest = digestWordLayoutKey(JSON.stringify(registry));
  digests.set(registry, digest);
  return digest;
}

/**
 * Short digest of a serialized layout key that is only compared, never parsed.
 *
 * @param text - Serialized key.
 * @returns Length plus two independently seeded 53-bit hashes.
 */
export function digestWordLayoutKey(text: string): string {
  return `${text.length.toString(36)}-${hash53(text, 0x2b7e1516)}${hash53(text, 0x5851f42d)}`;
}

/**
 * @param text - Serialized registry.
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
