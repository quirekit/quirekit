import type { QuireBlockLayoutInput } from "../engine/block-types";
import type { QuireChildSpanList } from "@quirekit/layout/block-flow";

/** Child span list of each container input that was collected as spans. */
const inputSpans = new WeakMap<QuireBlockLayoutInput, QuireChildSpanList<QuireBlockLayoutInput>>();

/**
 * Creates a container input whose children are held as a span list.
 *
 * `children` stays readable: the first read places every child and returns the
 * complete array. Readers that know about spans use the list instead and leave
 * unchanged children unplaced.
 *
 * @param fields - Own fields of the container input.
 * @param list - Children of the container.
 * @returns Container input with a lazily built `children` array.
 */
export function createQuireSpannedContainerInput(
  fields: Pick<QuireBlockLayoutInput, "id" | "range" | "minHeight">,
  list: QuireChildSpanList<QuireBlockLayoutInput>
): QuireBlockLayoutInput {
  const input: QuireBlockLayoutInput = { ...fields };
  Object.defineProperty(input, "children", { enumerable: true, configurable: true, get: () => list.toArray() });
  inputSpans.set(input, list);
  return input;
}

/**
 * @param input - Block input.
 * @returns Its child span list, or undefined when its children are a plain array or absent.
 */
export function readQuireBlockInputSpans(
  input: QuireBlockLayoutInput
): QuireChildSpanList<QuireBlockLayoutInput> | undefined {
  return inputSpans.get(input);
}

/**
 * @param input - Block input.
 * @returns Whether the input is a container, answered without placing spanned children.
 */
export function hasQuireBlockInputChildren(input: QuireBlockLayoutInput): boolean {
  return inputSpans.has(input) || input.children !== undefined;
}

/**
 * Tests the children of a container that are not stable leaves.
 *
 * A stable leaf has no children, provider, source capability, flow exclusion
 * or flow-exclusion gap, so a predicate looking for any of those is false on
 * it. Spanned containers therefore test only their other children; containers
 * with a plain child array test every child.
 *
 * @param input - Container input.
 * @param test - Predicate that is false for every stable leaf.
 * @returns Whether any tested child satisfies the predicate.
 */
export function someQuireUnstableChildInput(
  input: QuireBlockLayoutInput,
  test: (child: QuireBlockLayoutInput) => boolean
): boolean {
  const list = inputSpans.get(input);
  if (list === undefined) return input.children?.some(test) ?? false;
  for (const span of list.spans) {
    if (span.stable) continue;
    for (let offset = 0; offset < span.count; offset += 1) {
      if (test(span.source[span.sourceStart + offset]!)) return true;
    }
  }
  return false;
}
