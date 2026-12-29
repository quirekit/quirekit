import { useId, useState } from "react";
import { v4 as uuid } from "uuid";
import type { DataField, DataOperation, DataOption } from "@quirekit/data-view";
import { dataViewMessages, dataFieldOperation, dataFieldTypes, optionColor, dataViewOptionColors } from "@quirekit/data-view-editor/controls";
import { QuireButton, QuireIconButton, QuireIcon, QuireInput, QuireSelect, QuireField, QuireTag, QuireTaskPanel } from "@quirekit/ui-react";
import type { ProjectionProps } from "./types";

/** @param props - One captured schema and its host acceptance boundary. @returns Validated field draft. */
export function FieldEditor({id,anchor,data,apply,locked,compact,en,error,close}: ProjectionProps & {
  id:string; anchor:HTMLElement; error:string; close:() => void;
}) {
  const field = data.fields.find(item => item.id === id);
  const [name,rename] = useState(field?.name ?? ""), [invalid,validate] = useState(false);
  const [type,choose] = useState<DataField["type"]>(field?.type ?? "text");
  const [options,edit] = useState<readonly DataOption[]>(field && "options" in field ? field.options : []);
  const t = dataViewMessages(en);
  const form = useId(), title = field ? t.editField : t.addField;
  const types = dataFieldTypes(en);
  const colors = dataViewOptionColors(en);
  /** @param change - One complete host proposal. */
  async function submit(change: () => DataOperation) {
    if (apply && !locked && await apply(change)) close();
  }
  /** @param index - Stable option ordinal. @param change - Metadata only, independent of ID. */
  function update(index: number, change: Partial<DataOption>) {
    edit(options.map((item,key) => index === key ? {...item,...change} : item));
  }
  return <QuireTaskPanel open title={title} width={360} maxHeight="min(76dvh, 640px)" busy={locked}
    presentation={compact ? "bottom" : "auto"} anchorEl={() => anchor} finalFocusEl={() => anchor}
    onOpenChange={visible => { if (!visible) close(); }}
    footer={<div className="dv-field-footer">
      {field && field.id !== data.primaryFieldId && <QuireButton variant="outline" color="danger" disabled={locked}
        onClick={() => submit(() => ({type:"delete-field",fieldId:field.id}))}>{t.deleteField}</QuireButton>}
      <span className="dv-spacer"/>
      <QuireButton variant="outline" disabled={locked} onClick={close}>{t.cancel}</QuireButton>
      <QuireButton form={form} type="submit" variant="solid" color="primary" disabled={locked} busy={locked}>
        {field ? t.saveField : t.createField}
      </QuireButton>
    </div>}>
    <form className="dv-fields" id={form} onSubmit={event => {
      event.preventDefault(); validate(!name.trim());
      if (name.trim()) void submit(() => dataFieldOperation(field,field?.id ?? uuid(),name,type,options));
    }}>
      <QuireField label={t.fieldName} required invalid={invalid} width="100%"
        errorText={invalid ? t.missingName : ""}>{({controlProps}) =>
        <QuireInput {...controlProps} value={name} width="100%" maxLength={100} readOnly={locked}
          placeholder={t.fieldPlaceholder} onValueChange={value => { rename(value); validate(false); }}/>}</QuireField>
      <QuireField label={t.fieldType} width="100%">
        <QuireSelect label={t.fieldType} value={type} items={types} width="100%" layerOffset={1}
          disabled={locked || field?.id === data.primaryFieldId} onValueChange={value => { if (value) choose(value as DataField["type"]); }}/>
      </QuireField>
      {(type === "singleSelect" || type === "multiSelect") && <div className="dv-options">
        {options.map((item,index) => <div key={item.id} className="dv-option">
          <QuireInput value={item.label} aria-label={t.option+(index+1)} placeholder={t.optionPlaceholder} required readOnly={locked} width="100%"
            onValueChange={label => update(index,{label})}/>
          <QuireIconButton label={t.removeOption+(index+1)} variant="outline" disabled={locked}
            onClick={() => edit(options.filter(option => option.id !== item.id))}><QuireIcon name="trash"/></QuireIconButton>
          <div className="dv-option-meta"><QuireSelect label={t.option+(index+1)+t.optionColor}
            items={colors} value={optionColor(item)} width="110px" layerOffset={1} disabled={locked}
            onValueChange={value => { const color = colors.find(option => option.value === value); if (color) update(index,{color:color.value}); }}/>
            <QuireTag color={optionColor(item)} variant="soft">{item.label || t.label}</QuireTag>
          </div>
        </div>)}
        <QuireButton variant="outline" disabled={locked} onClick={() => edit([...options,{id:uuid(),label:t.newOption}])}>
          {t.addOption}
        </QuireButton>
      </div>}
      {error && <p className="dv-field-error" role="alert">{error}</p>}
      <small>{field ? t.typeHint
        : t.createHint}</small>
    </form>
  </QuireTaskPanel>;
}
