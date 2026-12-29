import { Fragment, useId, useMemo } from "react";
import { createEditorSealDraft, editorSealFields, updateEditorSealField } from "@quirekit/editor-ui/controls";
import { QuireField, QuireInput, QuireInputNumber, QuireSegmented, QuireSelect } from "@quirekit/ui-react";
import type { SealFormProps } from "./types";

/** @param props - Host-owned appearance draft. @returns Localized fields and the escaped artwork from the seal renderer. */
export function EditorSealForm({value, locale, onChange, popupAttributes}: SealFormProps) {
  const id = useId();
  const fields = useMemo(() => editorSealFields(value,locale), [value,locale]);
  return <div className="qk-editor-seal-form qk-layout-panel">
    <div className="qk-editor-seal-form__preview" aria-hidden="true" dangerouslySetInnerHTML={{__html:fields.preview}}/>
    <div className="qk-editor-seal-form__fields qk-layout-stack">
      <QuireSelect width="100%" data-field="seal-preset" contentProps={{lang:locale,...popupAttributes}} label={fields.presetLabel}
        items={fields.presets} value={value.preset} onValueChange={next => { if (next) onChange(createEditorSealDraft(next,value)); }}/>
      <p className="qk-editor-seal-form__note qk-layout-caption">{fields.basis}</p>
      {fields.text.map(item => <Fragment key={item.field}>
        <label htmlFor={id + item.field}>{item.label}</label>
        <QuireInput id={id + item.field} width="100%" type="text" data-field={"seal-" + item.field} value={item.value}
          clearable={item.clearable} placeholder={item.placeholder} onValueChange={next => onChange(updateEditorSealField(value,item.field,next))}/>
      </Fragment>)}
      <div className="qk-editor-seal-form__row qk-layout-stack">
        {fields.dimensions.map(item => <QuireField key={item.field} label={item.label}>{({controlProps}) =>
          <QuireInputNumber {...controlProps} {...fields.bounds} label={item.label} data-field={"seal-" + item.field} size="sm"
            value={item.value} onValueChange={next => onChange(updateEditorSealField(value,item.field,next))}/>}</QuireField>)}
      </div>
      <span className="qk-editor-seal-form__caption" aria-hidden="true">{fields.borderLabel}</span>
      <QuireSegmented equal size="sm" label={fields.borderLabel} items={fields.borders} value={String(value.design.border)}
        onValueChange={next => { if (next) onChange(updateEditorSealField(value,"border",next)); }}/>
    </div>
  </div>;
}
