import { useRef, useState } from "react";
import { QuireIcon, QuireIconButton, QuireMenu, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui-react";
import type { SourceInsertionControls } from "@quirekit/msfe-core";
import { blockLabels, chooseMdEntry, mdEmptyEntry, mdEntryLabels, type MdBlockInsertionRequest } from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";
import type { MdEditorProps } from "../../types";
import { MobileInsertion } from "../../toolbar/insertion";
import { InsertionList } from "./menu";

/** @param props - The blank line held by the native block rail. @returns One pinned insertion menu. */
export function EmptyEntry({ controls, layer, portal, mentions, insert, open, change }: {
  controls:SourceInsertionControls; layer:HTMLElement; portal:HTMLElement | null; mentions:MdEditorProps["mentionSource"];
  insert(request:MdBlockInsertionRequest):void; open:boolean; change(value:boolean):void;
}) {
  const { locale, mobile } = useMdControls(), entry = useRef<HTMLDivElement>(null);
  const [error,setError] = useState(""), [sheet,setSheet] = useState(mobile);
  const labels = mdEntryLabels(locale), geometry = mdEmptyEntry(controls,layer);
  const target = {controls,side:"at"} as const;
  /** @param value - Pin the line only for the lifetime of the insertion menu. */
  function menu(value:boolean):void {
    controls.pin(value); setError("");
    if (value) setSheet(mobile);
    change(value);
    if (!value && !sheet) controls.focus();
  }
  /** @param value - Installed item belonging to the current source document. */
  function select(value:string):void {
    const action = chooseMdEntry(target,locale,value);
    if (action === "conflict") { setError(blockLabels(locale).stale); return; }
    if (action !== "close") insert(action);
    menu(false);
  }
  return <><div ref={entry} className="md-empty-insert" data-md-empty-insert="" data-qk-not-prose="" style={geometry.style}>
    <QuireTooltipRoot placement="top" disabled={open}><QuireTooltipTrigger asChild>
      <QuireIconButton label={labels.button} size="xs" color="neutral" variant="outline" aria-expanded={open}
        aria-haspopup={mobile ? "dialog":"menu"} style={geometry.button} className="md-empty-insert__button"
        onPointerDown={event => event.preventDefault()} onClick={() => menu(!open)}><QuireIcon name="plus" size={16}/></QuireIconButton>
    </QuireTooltipTrigger><QuireTooltipContent content={labels.menu}/></QuireTooltipRoot>
    {open && !sheet && <QuireMenu open portalTarget={portal ?? controls.editor.element.ownerDocument.body}
      anchorPoint={geometry.point} placement="bottom-start" width="224px" ariaLabel={labels.menu} initialFocus="menu"
      closeOnSelect={false} lang={locale} onOpenChange={value => {if (!value) menu(false);}}>
      <InsertionList target={target} mentions={!!mentions} select={select}/>
      {error && <p role="status" className="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{error}</p>}
    </QuireMenu>}
  </div>
  {open && sheet && <MobileInsertion editor={controls.editor} target={target} entry={() => entry.current}
    mentions={mentions} insert={insert} close={() => menu(false)}/>}</>;
}
