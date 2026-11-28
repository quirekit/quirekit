import { containerAiCapabilities } from "../ai/facts";

/**
 * Lets a product that registers more containers describe the plain ones, without its public types carrying the AI contract.
 * @param types - Container names to describe as callouts or collapsible blocks.
 * @returns Facts for `addAiCapabilities`.
 */
export function describeContainersForAi(types: readonly string[]): readonly unknown[] {
  return containerAiCapabilities(types);
}
