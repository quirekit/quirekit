import type {
  ClassicEditorContribution,
  ClassicEditorRenderContext
} from "../../types";
import { resolveClassicEditorContributionBehavior } from "./utils";
import { isClassicEditorPresentationActionAvailable } from "../../runtime/ui/presentation/actions";
import { readClassicEditorPresentationValue } from "../../runtime/ui/presentation/scope";
import { selectContributions } from "./utils";

const visibilityKey = Symbol("contribution-visibility");
const visibleListKey = Symbol("visible-contribution-list");
const visibleKindKey = Symbol("visible-contribution-kind");

/** Last visible lists of one registry directory, by contribution kind or the whole-directory key. */
const retainedLists = new WeakMap<readonly ClassicEditorContribution[], Map<unknown, readonly ClassicEditorContribution[]>>();

/**
 * Returns the previous list when a new presentation epoch selects the same contributions.
 *
 * Surfaces take these lists as component inputs; an equal list under a new
 * identity would rerender every one of them on each accepted editor state.
 *
 * @param contributions - Immutable registry directory owning the retained lists.
 * @param key - Contribution kind, or the whole-directory key.
 * @param next - Freshly filtered frozen list.
 * @returns The previous list when it holds the same items in the same order, otherwise the new one.
 */
function retainVisibleList<Item extends ClassicEditorContribution>(
  contributions: readonly ClassicEditorContribution[],
  key: unknown,
  next: readonly Item[]
): readonly Item[] {
  let lists = retainedLists.get(contributions);
  if (lists === undefined) {
    lists = new Map();
    retainedLists.set(contributions, lists);
  }
  const previous = lists.get(key) as readonly Item[] | undefined;
  if (previous !== undefined && previous.length === next.length && previous.every((item, index) => item === next[index])) return previous;
  lists.set(key, next);
  return next;
}

/**
 * Reports whether one contribution applies to the mounted product assembly.
 *
 * Static feature filtering already happened in the registry. This second phase
 * evaluates mounted capability and product-context conditions without mutating
 * plugin declarations.
 *
 * @param contribution - Registry contribution to evaluate.
 * @param context - Latest mounted product context.
 * @returns Whether the contribution may be presented.
 */
export function isClassicEditorContributionVisible(
  contribution: ClassicEditorContribution,
  context: ClassicEditorRenderContext
): boolean {
  return readClassicEditorPresentationValue(context, [visibilityKey, contribution],
    () => readContributionVisibility(contribution, context));
}

/**
 * Evaluates only the predicates needed to include one contribution.
 * @param contribution - Immutable registered contribution.
 * @param context - Current presentation epoch.
 * @returns Whether this contribution can be presented.
 */
function readContributionVisibility(
  contribution: ClassicEditorContribution,
  context: ClassicEditorRenderContext
): boolean {
  if (contribution.when?.(context) === false) return false;
  if (contribution.kind === "document-service") {
    const service = context.instance.registry.services.get(contribution.service);
    return contribution.operation === "import"
      ? service?.import !== undefined
      : service?.export !== undefined;
  }
  if ("action" in contribution) {
    return isClassicEditorPresentationActionAvailable(
      contribution.action,
      context,
      undefined,
      contribution.kind === "block-type" || contribution.kind === "insert-item"
        ? "menu"
        : contribution.kind === "selection-popup-item"
        ? "selection-popup"
        : contribution.kind === "ribbon-action-control"
          ? "ribbon"
          : "toolbar"
    );
  }
  if (!("behavior" in contribution)) return true;
  const behavior = resolveClassicEditorContributionBehavior(contribution);
  return context.instance.isContributionAvailable(behavior);
}

/**
 * Selects currently visible contributions without modifying the registry array.
 *
 * @param contributions - Static feature-filtered registry contributions.
 * @param context - Latest mounted product context.
 * @returns Readonly visible contributions; the same array while the visible set is unchanged.
 */
export function filterVisibleClassicEditorContributions(
  contributions: readonly ClassicEditorContribution[],
  context: ClassicEditorRenderContext
): readonly ClassicEditorContribution[] {
  return readClassicEditorPresentationValue(context, [visibleListKey, contributions],
    () => retainVisibleList(contributions, visibleListKey, Object.freeze(contributions.filter((contribution) =>
      isClassicEditorContributionVisible(contribution, context)
    ))));
}

/**
 * Selects a family without evaluating unrelated contribution predicates.
 * @param contributions - Immutable registry directory.
 * @param context - Current presentation epoch.
 * @param kind - Contribution family consumed by this surface.
 * @returns Readonly visible family in declaration order; the same array while the family is unchanged.
 */
export function selectVisibleClassicEditorContributions<Kind extends ClassicEditorContribution["kind"]>(
  contributions: readonly ClassicEditorContribution[],
  context: ClassicEditorRenderContext,
  kind: Kind
): readonly Extract<ClassicEditorContribution, { readonly kind: Kind }>[] {
  return readClassicEditorPresentationValue(context, [visibleKindKey, contributions, kind],
    () => retainVisibleList(contributions, kind, Object.freeze(selectContributions(contributions, kind).filter(contribution =>
      isClassicEditorContributionVisible(contribution, context)))));
}
