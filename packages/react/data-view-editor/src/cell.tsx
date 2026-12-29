import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { QuireButton, QuireCheckbox, QuireDateInput, QuireIcon, QuireInput, QuireInputNumber, QuireSelect, QuireTag, QuireTextarea } from "@quirekit/ui-react";
import { parseCellInput, type DataValue } from "@quirekit/data-view";
import { dataViewMessages, dataViewDisplayValue, optionColor, sameCellValue, type CellDirection } from "@quirekit/data-view-editor/controls";
import type { CellProps } from "./types";

/** @param props - Field, value and display language. @returns The same option tags and empty state as the native table. */
function Value({field,value,locale}: CellProps) {
  const en = locale.startsWith("en");
  const t = dataViewMessages(en);
  const choices = "options" in field ? field.options.filter(item => Array.isArray(value) ? value.includes(item.id) : item.id === value) : [];
  if (choices.length) return <span className="dv-cell-tags">
    {choices.map(item => <QuireTag key={item.id} color={optionColor(item)} size="sm" variant="soft">{item.label}</QuireTag>)}
  </span>;
  if (typeof value === "boolean") return <span className="dv-boolean"><QuireIcon name={value ? "check" : "minus"} size={16}/>
    {value ? t.yes : t.no}
  </span>;
  const text = dataViewDisplayValue(field,value,en);
  return <span className={!text ? "dv-cell-empty" : undefined}>{text || t.empty}</span>;
}

/** @param props - Field and record identity. @returns One editable field with a display action and a short-lived input. */
export function Cell(props: CellProps) {
  const {field,id,value,apply,primary,locale,navigate,size="sm"} = props;
  const en = locale.startsWith("en"), multiline = props.multiline && field.type === "text" && !primary;
  const t = dataViewMessages(en);
  const root = useRef<HTMLDivElement>(null);
  const [editing,edit] = useState(false), [draft,setDraft] = useState("");
  const [error,report] = useState("");
  const [selection,choose] = useState<readonly string[]>([]);
  const committing = useRef(false);
  useEffect(() => { edit(false); }, [value,field.type,!apply]);
  useLayoutEffect(() => {
    if (editing && field.type !== "singleSelect" && field.type !== "boolean")
      root.current?.querySelector<HTMLElement>('input:not([type="hidden"]),textarea,button')?.focus();
  },[editing,field.type]);
  /** @param next - Typed value to persist, omitted for cancellation.
   * @param direction - Optional grid move. @param event - Owning keyboard input. @param restore - Retain focus after a deliberate completion. */
  function finish(next?: DataValue, direction?: CellDirection, event?: KeyboardEvent, restore = true) {
    if (committing.current) return;
    committing.current = true;
    edit(false);
    const receipt = next === undefined || !apply || sameCellValue(value,next) ? Promise.resolve(true)
      : apply(() => ({type:"set-cell",recordId:id,fieldId:field.id,value:next}));
    if (direction && event && navigate) navigate(id,field.id,{direction,value:next === undefined ? value : next},event,receipt);
    else if (restore) void receipt.then(() => root.current?.ownerDocument.defaultView?.requestAnimationFrame(() => {
      const element = root.current, document = element?.ownerDocument;
      if (document && (document.activeElement === document.body || element?.contains(document.activeElement))) element?.querySelector("button")?.focus();
    }));
  }
  /** @param event - Keyboard intent, omitted for blur.
   * Invalid text stays editable, without publishing a partial value to the document. */
  function commit(event?: KeyboardEvent) {
    if (committing.current) return;
    try {
      const direction = event?.key === "Tab" ? event.shiftKey ? "previous" : "next" : event ? event.shiftKey ? "up" : "down" : undefined;
      finish(parseCellInput(field,draft,primary,locale),direction,event,!!event);
    } catch (reason) {
      event?.preventDefault(); event?.stopPropagation();
      report(reason instanceof Error ? reason.message : String(reason));
    }
  }
  const choices = field.type === "singleSelect" ? field.options.map(item => ({value:"option:"+item.id,label:item.label})) :
    [{value:"true",label:t.yes},{value:"false",label:t.no}];
  const selected = value === null ? "$null" : field.type === "boolean" ? String(value) : "option:"+value;
  return <div ref={root} className="dv-cell dv-control-geometry" data-size={size} data-align={field.type === "number" ? "end" : "start"}>
    {!apply ? <span className="dv-cell-text"><Value {...props}/></span> : !editing ?
      <QuireButton size={size} variant="ghost" className="dv-cell-action"
        aria-label={t.edit+field.name+t.colon+dataViewDisplayValue(field,value,en)}
        onKeyDown={event => {
          if (!navigate || event.nativeEvent.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
          const arrows: Readonly<Record<string,CellDirection>> = {ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right"};
          const direction = event.key === "Tab" ? event.shiftKey ? "previous" : "next" : arrows[event.key];
          if (direction) navigate(id,field.id,{direction,value},event.nativeEvent,Promise.resolve(true));
        }}
        onClick={() => {
          committing.current = false;
          report(""); setDraft(String(value ?? "")); choose(Array.isArray(value) ? value : []); edit(true);
        }}>
        <span className="dv-cell-content"><Value {...props}/></span>
      </QuireButton> :
      <div className="dv-cell-editor" onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(); return; }
        if (["multiSelect","singleSelect","boolean","date"].includes(field.type)) return;
        if (event.key === "Enter" && (!multiline || event.ctrlKey || event.metaKey)) {
          event.preventDefault(); event.stopPropagation(); commit(event.nativeEvent);
        } else if (event.key === "Tab" && navigate) commit(event.nativeEvent);
      }}>
        {field.type === "multiSelect" ? <div className="dv-multi">
          {field.options.map(option => <QuireCheckbox key={option.id} label={option.label} checked={selection.includes(option.id)}
            onCheckedChange={checked => choose(checked ? [...selection,option.id] : selection.filter(v => v !== option.id))}>{option.label}</QuireCheckbox>)}
          <QuireButton size={size} variant="soft" onClick={() => finish([...selection])}>{t.done}</QuireButton>
        </div> : field.type === "singleSelect" || field.type === "boolean" ?
          <QuireSelect open label={field.name} width="100%" size={size} items={[{value:"$null",label:t.unset},...choices]} value={selected}
            onOpenChange={open => { if (!open) queueMicrotask(() => finish()); }}
            onValueChange={v => { if (v !== undefined) finish(v === "$null" ? null : field.type === "boolean" ? v === "true" : v.slice(7)); }}/> :
          field.type === "date" ? <QuireDateInput label={field.name} size={size} clearable value={typeof value === "string" ? value : null}
            onValueChange={next => finish(next)}/> :
          field.type === "number" ? <QuireInputNumber label={field.name} size={size} width="100%" value={draft}
            onValueChange={setDraft} onFocusChange={({focused}) => !focused && commit()}/> :
          multiline ? <QuireTextarea aria-label={field.name} rows={4} autoResize maxRows={12} size={size} width="100%"
            value={draft} onValueChange={setDraft} onBlur={() => commit()}/> :
          <QuireInput aria-label={field.name} size={size} width="100%" value={draft} onValueChange={setDraft}
            {...field.type === "datetime" && {placeholder:"2026-10-18T09:00:00+08:00"}} onBlur={() => commit()}/>}
        {error && <p role="alert" className="dv-error">{error}</p>}
      </div>}
  </div>;
}
