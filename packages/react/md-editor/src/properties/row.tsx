import { useState } from "react";
import { mdPropertyRow, removeMdProperty } from "@quirekit/md-editor/controls";
import { QuireButton, QuireIcon, QuireInput, QuireSwitch, QuireTextarea } from "@quirekit/ui-react";
import type { DocumentPropertiesProps, DocumentProperty } from "@quirekit/msfe-markdown-extras";
import { PropertyAction, PropertyActions } from "./action";
import { usePropertyForm } from "./form";
import { PropertyValue } from "./value";

/** @param props - One source field, including the original key for updates. @returns Inline editor or typed preview. */
export function PropertyRow({ view, entry, hidden }: { view: DocumentPropertiesProps; entry: DocumentProperty; hidden: boolean }) {
  const form = usePropertyForm(view, entry);
  const [expanded, expand] = useState(false);
  const [long, overflow] = useState(false);
  const row = mdPropertyRow(view, entry);
  const preview = <PropertyValue entry={entry} expanded={expanded} english={view.locale === "en"} overflow={overflow}/>;
  /** Wait for the source projection to remove this row before focusing its neighbor. */
  function remove(): void {
    const element = form.root.current;
    if (!element) return;
    const result = removeMdProperty(view, entry, element);
    if (typeof result === "string") form.report(result);
    else element.ownerDocument.defaultView?.requestAnimationFrame(result);
  }
  return <div ref={form.root} hidden={hidden} className="md-properties__row" data-property-key={entry.key} onKeyDown={form.keyDown}>
    <div className="md-properties__key" title={entry.key}>
      {typeof entry.value === "number" ? <span aria-hidden="true">#</span> : <QuireIcon name={row.icon} size={16}/>}
      <span>{entry.key}</span>
    </div>
    <div className={"md-properties__value" + (expanded ? " md-properties__value--expanded" : "")}>
      {form.draft ? <>
        <div className="md-properties__editor">
          {row.toggle ? <QuireSwitch label={entry.key} checked={form.draft.text === "true"} size="sm" onCheckedChange={value => form.text(String(value))}/>
            : row.multiline ? <QuireTextarea value={form.draft.text} aria-label={entry.key} rows={2} maxRows={6} autoResize width="100%"
              size="sm" invalid={!!form.error} onValueChange={form.text}/>
            : <QuireInput value={form.draft.text} aria-label={entry.key} width="100%" size="sm" invalid={!!form.error} onValueChange={form.text}/>}
          <PropertyActions text={row} form={form}/>
        </div>
        {row.list && <small className="md-properties__muted">{row.listHint}</small>}
      </> : <div className="md-properties__preview">
        {row.editable ? <QuireButton data-property-edit className="md-properties__value-button" size="sm" variant="ghost"
          aria-label={row.edit} onClick={form.begin} trailing={<QuireIcon className="md-properties__edit-hint" name="edit" size={12}/>}>
          {preview}
        </QuireButton> : <div className="md-properties__readonly">{preview}</div>}
        {long && <PropertyAction label={expanded ? row.collapse : row.expand} aria-expanded={expanded}
          icon={expanded ? "chevronUp" : "chevronDown"} onClick={() => expand(!expanded)}/>}
        {row.editable && <PropertyAction className="md-properties__remove" label={row.remove} icon="trash" onClick={remove}/>}
      </div>}
      {!row.simple && <QuireButton className="md-properties__source-hint" size="xs" variant="ghost" onClick={view.editSource}>{row.source}</QuireButton>}
      {form.error && <div role="alert" className="md-properties__error">{form.error}</div>}
    </div>
  </div>;
}
