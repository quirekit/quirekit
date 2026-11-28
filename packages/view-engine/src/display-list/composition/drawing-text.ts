import type { QuireLayoutSnapshot } from "../../editor-layout";
import type { QuireLayoutNode } from "../../layout";

type QuireLayerContribution = NonNullable<
  QuireLayoutSnapshot["layerContributions"]
>[number];

/** Resolves and consumes the story root paired with one accepted object shell. */
export type QuireDrawingTextContentRootResolver = (
  contribution: QuireLayerContribution
) => QuireLayoutNode | undefined;

/**
 * Indexes attached drawing-text roots by logical object and page occurrence.
 *
 * The story remains an independent layout authority. This index only binds its
 * paint commands to the accepted shell occurrence so one object crosses the
 * canonical layer stack as an atomic content group.
 *
 * @param roots - Attached drawing-text roots in stable occurrence order.
 * @returns Resolver that consumes at most one matching root per contribution.
 */
export function createQuireDrawingTextContentRootResolver(
  roots: readonly QuireLayoutNode[]
): QuireDrawingTextContentRootResolver {
  const rootsByOccurrence = new Map<string, QuireLayoutNode[]>();

  for (const root of roots) {
    const region = root.layoutOwner?.region;
    if (region?.kind !== "drawing-text") continue;
    const key = createOccurrenceKey(region.rootId.value, "root:word-drawing-text:", region.visualInstanceId);
    if (key === null) {
      continue;
    }
    const candidates = rootsByOccurrence.get(key);
    if (candidates === undefined) {
      rootsByOccurrence.set(key, [root]);
    } else {
      candidates.push(root);
    }
  }

  return (contribution) => {
    const region = contribution.owner.region;
    if (region.kind !== "floating-object") return undefined;
    const key = createOccurrenceKey(region.regionId.value, "region:anchored-object:", region.visualInstanceId);
    return key === null ? undefined : rootsByOccurrence.get(key)?.shift();
  };
}

/**
 * Combines logical object identity with the page-local occurrence.
 *
 * @param id - Stable owner id carrying the drawing object identity.
 * @param prefix - Role-specific prefix that precedes the object id.
 * @param visualInstanceId - Optional occurrence identity supplied by pagination.
 * @returns Stable paint-composition key, or null for an unrelated region.
 */
function createOccurrenceKey(id: string, prefix: string, visualInstanceId: string | undefined): string | null {
  if (!id.startsWith(prefix)) return null;
  const pageMatch = visualInstanceId?.match(/(?:^|:)page:(\d+)(?::|$)/u);
  return `${id.slice(prefix.length)}\u0000${pageMatch?.[1] ?? "continuous"}`;
}
