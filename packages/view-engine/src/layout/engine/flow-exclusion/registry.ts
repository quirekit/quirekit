import type { QuireBlockLayoutInput } from "../block-types";
import {
  createOwnedActiveExclusions,
  type QuireActiveBlockFlowExclusion
} from "./reflow";

/** Inputs needed to collect placed exclusions for every independent flow scope. */
export interface CollectScopeExclusionsOptions {
  /** Current shaped inputs that own local exclusions. */
  readonly source: readonly QuireBlockLayoutInput[];
  /** Scope identity parallel to source inputs. */
  readonly scopeIds: readonly number[];
  /** Current sibling block offsets parallel to source inputs. */
  readonly blockOffsets: readonly number[];
}

/**
 * Collects every placed exclusion before any sibling is reflowed.
 *
 * @param options - Source ownership, scope ids, and offsets.
 * @returns Complete exclusion registry keyed by independent flow-scope id.
 */
export function collectScopeExclusions(
  options: CollectScopeExclusionsOptions
): ReadonlyMap<number, readonly QuireActiveBlockFlowExclusion[]> {
  const registry = new Map<number, QuireActiveBlockFlowExclusion[]>();

  for (let index = 0; index < options.source.length; index += 1) {
    const input = options.source[index];
    const scopeId = options.scopeIds[index];
    if (input === undefined || scopeId === undefined) continue;

    // The unpaginated flow knows no page edges; only a page band supplied by
    // pagination feedback bounds an exclusion to its page.
    const exclusions = createOwnedActiveExclusions(
      input.localFlowExclusions ?? [],
      options.blockOffsets[index] ?? 0
    );
    if (exclusions.length === 0) continue;

    registry.set(scopeId, [...(registry.get(scopeId) ?? []), ...exclusions]);
  }

  return registry;
}
