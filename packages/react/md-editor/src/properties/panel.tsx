import { useState } from "react";
import { mdPropertyPanel } from "@quirekit/md-editor/controls";
import { QuireButton, QuireCollapsible, QuireIcon, QuireInput } from "@quirekit/ui-react";
import type { DocumentPropertiesProps } from "@quirekit/msfe-markdown-extras";
import { PropertyActions } from "./action";
import { usePropertyForm } from "./form";
import { PropertyRow } from "./row";

/** @param view - Accepted YAML snapshot. @returns The document-local, source-preserving properties disclosure. */
export function MdDocumentProperties(view: DocumentPropertiesProps) {
  const [all, showAll] = useState(false);
  const form = usePropertyForm(view, undefined, () => showAll(true));
  const text = mdPropertyPanel(view);
  return <section ref={form.root} className="msfe-document-properties md-properties" tabIndex={-1} aria-label={text.title}>
    <QuireCollapsible open={!view.collapsed} onOpenChange={open => view.setCollapsed(!open)} title={text.title} size="sm" variant="plain"
      trigger={<span className="md-properties__heading"><QuireIcon name="slidersHorizontal" size={16}/><span>{text.title}</span>
        <span className="md-properties__muted">{view.data.entries.length}</span></span>}>
      <div className="md-properties__rows">
        {view.data.entries.map((entry, index) =>
          <PropertyRow key={entry.key} view={view} entry={entry} hidden={!all && index >= text.limit}/>)}
      </div>
      {form.draft && <div data-property-add className="md-properties__add" onKeyDown={form.keyDown}>
        <QuireInput value={form.draft.key} onValueChange={form.key} aria-label={text.name} placeholder={text.name} width="100%" size="sm"/>
        <div className="md-properties__editor">
          <QuireInput value={form.draft.text} onValueChange={form.text} aria-label={text.value} placeholder={text.value} width="100%" size="sm"/>
          <PropertyActions text={text} form={form}/>
        </div>
        {form.error && <div role="alert" className="md-properties__error">{form.error}</div>}
      </div>}
      <div className="md-properties__footer">
        {!view.readOnly && !form.draft && <QuireButton data-property-add-trigger size="sm" variant="ghost" onClick={form.begin}
          leading={<QuireIcon name="plus"/>}>{text.add}</QuireButton>}
        {text.extra > 0 && <QuireButton size="sm" variant="ghost" aria-expanded={all} onClick={() => showAll(!all)}>
          {all ? text.fewer : text.more}
        </QuireButton>}
        <QuireButton className="md-properties__source" size="sm" variant="ghost" onClick={view.editSource}
          leading={<QuireIcon name="code"/>}>{text.source}</QuireButton>
      </div>
    </QuireCollapsible>
  </section>;
}
