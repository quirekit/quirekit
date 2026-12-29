import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { QuireButton, QuireCheckbox, QuireIcon, QuireIconButton, QuireInput, QuireSegmented } from "@quirekit/ui-react";
import { bindMdSearchMode, focusMdSearchField, mdSearchPanel, type MdSearchMode } from "@quirekit/md-editor/controls";
import type { SearchPanelProps } from "@quirekit/msfe-core";
import { useMdControls } from "./context";

/** @param props - Editor-owned query, matches and commands. @returns A compact search panel mounted by MSFE. */
export function SearchPanel({ view }: { view: SearchPanelProps }) {
  const { text, locale } = useMdControls();
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<MdSearchMode>("find"), [replaced, setReplaced] = useState<number | null>(null);
  const { matches, query, readOnly } = view;
  const { status, searchable, items, flags, replaceAll } = mdSearchPanel(view, locale, replaced);
  /** @param requested - A segmented value or a new request from an open editor panel. */
  function activate(requested: string | null | undefined): void {
    if (requested !== "find" && requested !== "replace") return;
    const next = readOnly ? "find" : requested;
    if (next === mode) focusMdSearchField(root.current, next);
    else setMode(next);
  }
  useLayoutEffect(() => {
    if (root.current) return bindMdSearchMode(root.current, activate);
  }, [mode, readOnly]);
  useLayoutEffect(() => {
    if (readOnly && mode === "replace") { setMode("find"); return; }
    focusMdSearchField(root.current, mode);
  }, [mode, readOnly]);
  useEffect(() => { setReplaced(null); }, [query.search, query.replace, query.regexp, query.caseSensitive, query.wholeWord]);
  useEffect(() => { if (matches.total > 0) setReplaced(null); }, [matches.total]);
  return <section ref={root} className="qk-floating-panel md-search" role="search" aria-label={text.searchTitle}>
    <header className="qk-floating-panel__header md-search__header">
      <h2 className="qk-floating-panel__title">{text.searchTitle}</h2>
      <QuireIconButton inline className="qk-panel-close" label={text.searchClose} title={text.searchClose} onClick={() => view.run("close")}>
        <QuireIcon name="close" size={16} />
      </QuireIconButton>
    </header>
    <div className="md-search__body qk-layout-form">
      {!readOnly && <QuireSegmented equal size="sm" label={text.searchMode} value={mode} items={items} onValueChange={activate} />}
      <QuireInput width="100%" size="sm" clearable name="search" main-field="true" aria-label={text.searchFind}
        placeholder={text.searchFindPlaceholder} value={query.search} onValueChange={search => view.setQuery({ search })} />
      {mode === "replace" && <QuireInput width="100%" size="sm" name="replace" aria-label={text.searchReplace} placeholder={text.searchReplacePlaceholder}
        value={query.replace} onValueChange={replace => view.setQuery({ replace })} />}
      <div className="md-search__options" role="group" aria-label={text.searchOptions}>
        {flags.map(({ field, label }) => <QuireCheckbox key={field} size="sm" label={label} checked={query[field]}
          onCheckedChange={value => view.setQuery({ [field]: value === true })} />)}
      </div>
      <div className="md-search__navigation qk-layout-row">
        <p className="md-search__status qk-layout-caption" role="status" aria-live="polite">{status}</p>
        <QuireIconButton size="sm" label={text.searchPrevious} title={text.searchPrevious} disabled={!searchable} onClick={() => view.run("previous")}><QuireIcon name="chevronUp" size={16} /></QuireIconButton>
        <QuireIconButton size="sm" label={text.searchNext} title={text.searchNext} disabled={!searchable} onClick={() => view.run("next")}><QuireIcon name="chevronDown" size={16} /></QuireIconButton>
      </div>
      {mode === "replace" && <div className="md-search__actions">
        <QuireButton variant="soft" size="sm" disabled={!searchable} onClick={() => view.run("replace")}>{text.searchReplaceOne}</QuireButton>
        <QuireButton color="primary" variant="solid" size="sm" disabled={!searchable} onClick={() => setReplaced(replaceAll())}>{text.searchReplaceAll}</QuireButton>
      </div>}
    </div>
  </section>;
}
