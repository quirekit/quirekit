import { useLayoutEffect, useRef, useState } from "react";
import { QuireButton, QuireCheckbox, QuireIcon, QuireIconButton, QuireInput, QuireSegmented } from "@quirekit/ui-react";
import { editorSearchMode, editorSearchModes, editorSearchKey, editorSearchOptions, editorSearchPart, editorSearchRowId, editorSearchRows,
  revealEditorSearchRow, searchRowHeight, searchViewportHeight } from "@quirekit/editor-ui/controls";
import type { SearchPanelProps } from "./types";

/** @param props - Committed search snapshot. @returns Windowed results following the current match. */
function Results({labels,results,onSelect,legacyClassPrefix:prefix}: SearchPanelProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [top,setTop] = useState(0);
  const active = results.activeIndex;
  useLayoutEffect(() => { setTop(revealEditorSearchRow(viewport.current, active)); },[active]);
  const rows = editorSearchRows(results, top);
  return <div ref={viewport} className={editorSearchPart(prefix,"-results")} role="listbox" aria-label={labels.results}
    aria-activedescendant={active >= 0 ? editorSearchRowId(prefix,active) : undefined}
    style={{maxHeight:searchViewportHeight}} onScroll={event=>setTop(event.currentTarget.scrollTop)}>
    <div className="qk-layout-relative" style={{height:results.count * searchRowHeight}}>
      {rows.map(({index,snippet:item}) => <button key={index} id={editorSearchRowId(prefix,index)} type="button" role="option"
        className={editorSearchPart(prefix,"-results__row")} aria-selected={index === active}
        style={{top:index * searchRowHeight,height:searchRowHeight}} onClick={() => onSelect({kind:"index",index})}>
        {item && <>
          {item.location && <span className={editorSearchPart(prefix,"-results__location")}>{item.location}</span>}
          {item.truncatedBefore && <span>…</span>}{item.before}<mark>{item.text}</mark>{item.after}{item.truncatedAfter && <span>…</span>}
        </>}
      </button>)}
    </div>
  </div>;
}

/** @param props - Product-owned query and result navigation. @returns A controlled find/replace surface with IME-safe navigation. */
export function EditorUISearchPanel(props: SearchPanelProps) {
  const {state,labels,editable,onChange,onSelect} = props;
  const field = useRef<HTMLInputElement>(null);
  const mode = editorSearchMode(editable,state.mode);
  const replace = mode === "replace";
  const correcting = useRef(false);
  useLayoutEffect(() => {
    // A controlled host can defer the change while replacing its state object.
    const pending = mode !== state.mode;
    const notify = pending && !correcting.current;
    correcting.current = pending;
    if (notify) onChange({...state,mode});
  },[state,mode,onChange]);
  /** @param suffix - Shared element name. @returns Stable product and component selectors. */
  const part = (suffix = "") => editorSearchPart(props.legacyClassPrefix,suffix);
  useLayoutEffect(() => {
    if (state.focusRequest || props.autoFocus !== false) { field.current?.focus({preventScroll:true}); field.current?.select(); }
  },[state.focusRequest, props.autoFocus]);
  return <div className={part()}>
    {editable && <QuireSegmented equal size="sm" label={labels.mode} value={state.mode}
      items={editorSearchModes(labels)}
      onValueChange={value => { if (value) onChange({...state,mode:editorSearchMode(editable,value)}); }}/>}
    <div className={part("__field")}>
      <QuireInput ref={field} width="100%" size="sm" clearable type={props.findInputType ?? "text"} value={state.findText}
        maxLength={props.findMaxLength} aria-label={labels.find} placeholder={labels.findPlaceholder}
        onValueChange={findText => onChange({...state,findText})} onKeyDown={event => {
          const kind = editorSearchKey(event.nativeEvent);
          if (kind && !props.navigationDisabled) onSelect({kind});
        }}/>
    </div>
    {replace && <QuireInput width="100%" size="sm" value={state.replaceText} aria-label={labels.replaceWith}
      placeholder={labels.replacePlaceholder} onValueChange={replaceText => onChange({...state,replaceText})}/>}
    <div role="group" aria-label={labels.options} className={part("__options")}>
      {editorSearchOptions(props).map(({key,...option}) =>
        <QuireCheckbox key={key} size="sm" {...option} onCheckedChange={checked => {
          const next = {...state,[key]:checked === true};
          onChange(next);
          props.onOptionChange?.(next);
        }}/>)}
    </div>
    {props.extraOptions}
    <div className={part("__navigation")}>
      <p className={part("__status")} role="status" aria-live="polite">{props.status}</p>
      {(["previous","next"] as const).map(kind => <QuireIconButton key={kind} size="sm" label={labels[kind]} title={labels[kind]}
        disabled={!!props.navigationDisabled || !state.findText} onClick={() => onSelect({kind})}>
        <QuireIcon name={kind === "previous" ? "chevronUp" : "chevronDown"} size={16}/>
      </QuireIconButton>)}
    </div>
    {props.notice && <p className={part("__notice")}>{props.notice}</p>}
    {replace && <div className={part("__actions")}>
      <QuireButton variant="soft" size="sm" disabled={!!props.replaceDisabled || !state.findText}
        onClick={() => onSelect({kind:"replace"})}>{labels.replaceOne}</QuireButton>
      <QuireButton color="primary" variant="solid" size="sm" disabled={!!props.replaceAllDisabled || !state.findText}
        onClick={props.onReplaceAll}>{labels.replaceAll}</QuireButton>
    </div>}
    {props.committed && props.results.count > 0 && <Results {...props}/>}
  </div>;
}
