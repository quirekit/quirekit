import { documentSearchFeedback, documentSearchLabels, type EditorUISearchLabels, type EditorUISearchResults } from "@quirekit/editor-ui/controls";
import { mindMapSearchValues, mindMapWholeWordAvailable, type MindMapReplaceSkipReason, type MindMapSearchField } from "@quirekit/mind-map";
import type { MindEditorMessageKey, MindEditorTranslate } from "../../locale/types";
import { mindSearchCommitted, mindSearchScopes } from "./session";
import type { MindSearchScope, MindSearchState } from "./types";

const fieldNames: Record<MindMapSearchField, MindEditorMessageKey> = { text: "matchTopic", labels: "scopeLabels", note: "scopeNote", link: "scopeLink", relation: "scopeRelation", group: "scopeGroup" };
const skipNames: Record<MindMapReplaceSkipReason, MindEditorMessageKey> = { "invalid-link": "skipInvalidLink", "invalid-text": "skipInvalidText", "invalid-label": "skipInvalidLabel", "duplicate-label": "skipDuplicateLabel" };

/** @param locale - Workspace language. @param t - Workspace translator. @returns Shared panel copy, with the branch limit named for maps. */
export function mindSearchLabels(locale: string, t: MindEditorTranslate): EditorUISearchLabels {
  return { ...documentSearchLabels(locale), inSelection: t("inBranch") };
}

/** @param field - Searched field. @param t - Workspace translator. @returns Its display name. */
export function mindSearchFieldName(field: MindMapSearchField, t: MindEditorTranslate): string { return t(fieldNames[field]); }

/**
 * @param state - Bar state. @param locale - Workspace language. @param t - Workspace translator.
 * @returns Status line, skipped-replacement notice and the unsearched fields with matches.
 */
export function mindSearchFeedback(state: MindSearchState, locale: string, t: MindEditorTranslate) {
  const committed = mindSearchCommitted(state), outcome = state.outcome;
  const { status } = documentSearchFeedback(locale, { count: state.matches.length, activeIndex: state.active, excludedCount: 0,
    lastReplaceAll: outcome ? { replaced: outcome.replaced, skipped: outcome.skipped.length } : null }, committed);
  const reasons = new Map<MindMapReplaceSkipReason, number>();
  for (const skip of outcome?.skipped ?? []) reasons.set(skip.reason, (reasons.get(skip.reason) ?? 0) + 1);
  const notice = [...reasons].map(([reason, count]) => t(skipNames[reason], { count })).join("；") || undefined;
  const elsewhere = committed ? mindSearchScopes.filter(scope => state.elsewhere[scope]).map(scope =>
    ({ scope, label: t("matchElsewhere", { field: t(fieldNames[scope]), count: state.elsewhere[scope]! }) })) : [];
  return { committed, status, notice, elsewhere, wholeWordAvailable: mindMapWholeWordAvailable(state.findText) };
}

/** @param state - Committed search. @param t - Workspace translator. @returns Lazily read result rows. */
export function mindSearchResults(state: MindSearchState, t: MindEditorTranslate): EditorUISearchResults {
  const source = state.source, values = source ? mindMapSearchValues(source, state.query?.branch) : [];
  return { count: state.matches.length, activeIndex: state.active, version: state.generation,
    read(index, radius) {
      const match = state.matches[index];
      const value = match && values.find(item => item.field === match.field && item.owner === match.owner && item.label === match.label);
      if (!match || !value) return undefined;
      let from = Math.max(0, match.start - radius), to = Math.min(value.text.length, match.end + radius);
      // Context edges move off the middle of a surrogate pair.
      if (/[\udc00-\udfff]/u.test(value.text.charAt(from))) from--;
      if (/[\udc00-\udfff]/u.test(value.text.charAt(to))) to++;
      return { ...(match.field === "text" ? {} : { location: t(fieldNames[match.field]) }), before: value.text.slice(from, match.start).replace(/\s+/gu, " "),
        text: value.text.slice(match.start, match.end), after: value.text.slice(match.end, to).replace(/\s+/gu, " "), truncatedBefore: from > 0, truncatedAfter: to < value.text.length };
    } };
}
