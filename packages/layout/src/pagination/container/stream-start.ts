import { createQuireListedMeasuredContainer, readQuireMeasuredItemList } from "./item-list";
import type { QuireMeasuredContainer, QuireMeasuredContainerItem } from "./types";

/** First items already extended to a stream origin, so retained pagination keeps their identity. */
const extendedFirstItems = new WeakMap<QuireMeasuredContainerItem, { readonly origin: number; readonly item: QuireMeasuredContainerItem }>();

/**
 * Starts a paginated stream at its flow origin.
 *
 * The space between a stream's origin and its first item (such as the first
 * paragraph's space before) belongs to the stream start, which is not a page
 * break: it is kept on the first page instead of collapsing like the gap above
 * an item that a break moved to a new page. The first item is extended upward
 * so that page fitting, source bands and projection all include that space.
 *
 * @param container - Measured stream container in flow coordinates.
 * @param origin - Flow y coordinate where the stream begins.
 * @returns The container whose first item reaches the origin, or the container itself.
 */
export function startQuireMeasuredContainerAtOrigin(
  container: QuireMeasuredContainer,
  origin: number
): QuireMeasuredContainer {
  const list = readQuireMeasuredItemList(container);
  const first = list.at(0);
  if (first?.flowTop === undefined || !(first.flowTop > origin)) return container;
  const cached = extendedFirstItems.get(first);
  const extended = cached?.origin === origin ? cached.item
    : { ...first, flowTop: origin, height: first.height + first.flowTop - origin };
  if (cached?.item !== extended) extendedFirstItems.set(first, { origin, item: extended });
  return createQuireListedMeasuredContainer(container, {
    length: list.length,
    at: index => index === 0 ? extended : list.at(index)
  });
}
