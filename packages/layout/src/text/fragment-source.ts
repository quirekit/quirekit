import type { QuireTextFragment } from "./types";

/** Fragment whose paint-equivalent local geometry produced each shifted fragment. */
const textFragmentSourceStore =
  new WeakMap<QuireTextFragment, QuireTextFragment>();

/**
 * Attaches a retained source fragment to a shifted text fragment.
 *
 * @param fragment - Shifted text fragment that should inherit source metadata.
 * @param source - Retained source fragment before the shift or projection.
 * @returns Nothing.
 */
export function attachQuireTextFragmentSource(
  fragment: QuireTextFragment,
  source: QuireTextFragment
): void {
  if (fragment === source) {
    return;
  }

  textFragmentSourceStore.set(fragment, source);
}

/**
 * Reads the retained source fragment for a shifted text fragment.
 *
 * @param fragment - Text fragment to inspect.
 * @returns Source fragment metadata, or undefined when the fragment is original.
 */
export function readQuireTextFragmentSource(
  fragment: QuireTextFragment
): QuireTextFragment | undefined {
  return textFragmentSourceStore.get(fragment);
}
