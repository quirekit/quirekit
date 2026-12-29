import type { SearchPanelProps } from "@quirekit/msfe-core";
import { mdEditorMessages } from "../vue/messages";
import type { MdEditorLocale } from "../types";

/**
 * @param view - Immutable query and bounded count from MSFE.
 * @param locale - Active control labels.
 * @param replaced - Last successful replace-all count until the query or matches change.
 * @returns Shared controls, feedback and one transaction for replacement. MSFE owns field key events.
 */
export function mdSearchPanel(view: SearchPanelProps, locale: MdEditorLocale, replaced: number | null) {
  const { query, matches } = view;
  const text = mdEditorMessages[locale];
  const items = [
    { value: "find", label: text.searchFind },
    { value: "replace", label: text.searchReplace, disabled: view.readOnly },
  ];
  const flags = [
    { field: "caseSensitive", label: text.searchCaseSensitive },
    { field: "wholeWord", label: text.searchWholeWord },
    { field: "regexp", label: text.searchRegexp },
  ] as const;
  const total = String(matches.total) + (matches.limited ? "+" : "");
  const status = replaced !== null ? text.searchReplaced.replace("{count}", String(replaced))
    : !query.search ? text.searchIdle : !view.valid ? text.searchInvalid : !matches.total ? text.searchNone
    : matches.current ? text.searchCount.replace("{current}", String(matches.current)).replace("{total}", total)
    : text.searchTotal.replace("{total}", total);
  const searchable = !!query.search && !view.composing && view.valid && matches.total > 0;
  /** @returns Number replaced before the query result is invalidated, or null on rejection. */
  function replaceAll(): number | null {
    const count = matches.total;
    return searchable && !view.readOnly && view.run("replaceAll") ? count : null;
  }
  return { items, flags, status, searchable, replaceAll };
}
