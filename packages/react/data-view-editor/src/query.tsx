import { useRef, useState } from "react";
import { dataViewMessages, appendViewFilter, changeViewAppearance, changeViewField, fieldIcon, filterDescription, filterEntries, filterOperators,
  sortDataView, viewAppearance, viewSortActions, withFilterEntries } from "@quirekit/data-view-editor/controls";
import { QuireActionMenu, QuireButton, QuireCheckbox, QuireDateInput, QuireIcon, QuireIconButton, QuireInput, QuireMenu, QuireSelect, QuireTag, QuireTaskPanel } from "@quirekit/ui-react";
import type { ProjectionProps } from "./types";

/** @param props - Bound schema and projection. @returns A typed filter form preserving imported expressions. */
function Filters({data,view,en,change,locked}: ProjectionProps) {
  const t = dataViewMessages(en);
  const [id,setId] = useState(data.primaryFieldId);
  const [key,operator] = useState("contains"), [text,setText] = useState(""), [error,report] = useState("");
  const field = data.fields.find(item => item.id === id) ?? data.fields[0]!;
  const operators = filterOperators(field,en);
  const op = operators.find(item => item.value === key)?.value ?? operators[0]!.value;
  const choices = "options" in field ? field.options.map(item => ({value:item.id,label:item.label})) :
    [{value:"true",label:t.yes},{value:"false",label:t.no}];
  return <form className="dv-filter-form" onSubmit={event => {
    event.preventDefault();
    if (locked) return;
    const next = appendViewFilter(view,field,op,text,en);
    if (typeof next === "string") report(next);
    else { report(""); change(next); }
  }}>
    <strong>{t.matchAll}</strong>
    <QuireSelect label={t.filterField} items={data.fields.map(item => ({value:item.id,label:item.name}))}
      disabled={locked} value={field.id} width="100%" onValueChange={value => {
        if (value) { setId(value); operator(""); setText(""); report(""); }
      }}/>
    <QuireSelect label={t.condition} items={operators} disabled={locked} width="100%"
      value={op} onValueChange={value => operator(value ?? "")}/>
    {op !== "isEmpty" && op !== "isNotEmpty" && ("options" in field || field.type === "boolean"
      ? <QuireSelect label={t.filterValue} items={choices} value={text} disabled={locked} width="100%" onValueChange={value => setText(value ?? "")}/>
      : field.type === "date" ? <QuireDateInput label={t.filterValue} value={text || null} disabled={locked} onValueChange={value => setText(value ?? "")}/>
      : <QuireInput aria-label={t.filterValue} value={text} placeholder={t.filterPlaceholder} disabled={locked} width="100%" onValueChange={setText}/>)}
    {error && <p className="dv-error" role="alert">{error}</p>}
    <QuireButton type="submit" variant="soft" color="primary" disabled={locked} leading={<QuireIcon name="plus"/>}>{t.addCondition}</QuireButton>
  </form>;
}

/** @param props - Data and permission scope. @returns Grouping, field visibility and filter tools. */
export function Query(props: ProjectionProps) {
  const {data,view,locked,compact,change,en,apply} = props;
  const t = dataViewMessages(en);
  const presentation = compact ? "bottom" : "auto";
  const rules = filterEntries(view.query.filter);
  const filter = t.filter, fields = t.fields;
  const fieldTrigger = useRef<HTMLButtonElement>(null);
  const [showFields,fieldsOpen] = useState(false);
  /** @param trigger - Inside the transient field list. @param id - Existing field, or create. */
  function openField(trigger: HTMLElement, id: string) {
    const anchor = fieldTrigger.current ?? trigger;
    fieldsOpen(false);
    props.editField(id,anchor);
  }
  return <>
    <div className="dv-view-tools">
      <QuireTaskPanel title={filter} width={280} presentation={presentation} trigger={
        <QuireButton data-dv-filter-trigger variant="ghost" color={rules.length ? "primary" : "neutral"}
          leading={<QuireIcon name="filter"/>}>{filter}</QuireButton>}>
        <Filters {...props}/>
      </QuireTaskPanel>
      <QuireActionMenu actions={viewSortActions(data,view,en)} title={t.sortBy} presentation={presentation}
        onAction={({value}) => change(sortDataView(view,value))} trigger={
          <QuireButton variant="ghost" leading={<QuireIcon name="arrowUpDown"/>} disabled={locked}
            color={view.query.sort.length ? "primary" : "neutral"}>{t.sort}</QuireButton>}/>
      <QuireTaskPanel title={fields} open={showFields} onOpenChange={fieldsOpen} width={320} presentation={presentation} trigger={
        <QuireButton ref={fieldTrigger} data-dv-fields-trigger variant="ghost" leading={<QuireIcon name="columns"/>}>{fields}</QuireButton>}>
        <div className="dv-field-list">
          {[...view.visibleFieldIds.map(id => data.fields.find(item => item.id === id)!), ...data.fields.filter(item => !view.visibleFieldIds.includes(item.id))].map(field => {
            const index = view.visibleFieldIds.indexOf(field.id);
            return <div className="dv-field-row" key={field.id}>
              <QuireCheckbox label={t.show+field.name} checked={index >= 0} disabled={locked}
                onCheckedChange={checked => change(changeViewField(view,field.id,checked === true))}>
                <span className="dv-field-heading"><QuireIcon name={fieldIcon(field)} size={16}/>{field.name}</span>
              </QuireCheckbox>
              <span className="dv-spacer"/>
              {apply && <QuireIconButton size="xs" variant="ghost" disabled={locked} label={t.editColumn+field.name}
                onClick={event => openField(event.currentTarget,field.id)}><QuireIcon name="edit"/></QuireIconButton>}
              {index >= 0 && [-1,1].map(step => <QuireIconButton key={step} size="xs" variant="ghost"
                label={(step < 0 ? t.moveUp : t.moveDown)+field.name}
                disabled={locked || index+step < 0 || index+step >= view.visibleFieldIds.length} onClick={() => change(changeViewField(view,field.id,step))}>
                <QuireIcon name={step < 0 ? "moveUp" : "moveDown"}/>
              </QuireIconButton>)}
            </div>;
          })}
          {apply && <QuireButton className="dv-add-field" variant="ghost" disabled={locked} leading={<QuireIcon name="plus"/>}
            onClick={event => openField(event.currentTarget,"")}>{t.addField}</QuireButton>}
        </div>
      </QuireTaskPanel>
      <QuireMenu items={viewAppearance(view,en)} ariaLabel={t.viewOptions} onSelect={key => change(changeViewAppearance(view,key))}
        trigger={<QuireButton variant="ghost" disabled={locked} leading={<QuireIcon name="slidersHorizontal"/>}>{t.appearance}</QuireButton>}/>
      {view.type === "board" && <QuireTaskPanel title={t.groupCards} width={240} presentation={presentation}
        trigger={<QuireButton variant="ghost">{t.group}</QuireButton>}>
        <QuireSelect label={t.groupBy} value={view.groupBy} disabled={locked} width="100%"
          items={data.fields.filter(f => f.type === "singleSelect").map(f => ({label:f.name,value:f.id}))}
          onValueChange={id => { if (id) change({...view,groupBy:id,collapsedGroups:[]}); }}/>
      </QuireTaskPanel>}
    </div>
    {!!rules.length && <div className="dv-filter-chips" aria-label={t.currentFilters}><span>{filter}</span>
      {rules.map((rule,index) => <QuireTag key={index} variant="soft" color="primary" closable={!locked}
        onClose={() => change({...view,query:withFilterEntries(view.query,rules.filter((_,i) => i !== index))})}>
        {filterDescription(rule,data.fields,en)}
      </QuireTag>)}
    </div>}
  </>;
}
