import { useState } from "react";
import type { SourceBlockControls, SourceBlockSide } from "@quirekit/msfe-core";
import {
  QuireActionDirectory, QuireIcon, QuireMenu, QuireMenuGroup, QuireMenuItem, QuireMenuSubmenu,
  QuireMenuSeparator, QuireScrollArea, QuireTaskPanel,
} from "@quirekit/ui-react";
import {
  applyMdBlockAction, isMdInsertionSide, mdInsertionSides, blockActions, blockInsertionItems, blockLabels, blockToneStyle, mdBlockInsertionGroups,
  mobileActionDirectory, type MdBlockInsertionRequest, type MdBlockInsertionTarget,
} from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";
import { BlockAppearance } from "./appearance";

/** @param props - Captured revision and presentation. @returns Source-guarded commands and insertion groups. */
export function BlockMenu({ controls, close, mobile, portal, mentions, insert }: {
  controls: SourceBlockControls; close():void; mobile:boolean; portal:HTMLElement | null; mentions:boolean;
  insert(request:MdBlockInsertionRequest):void;
}) {
  const { locale } = useMdControls();
  const [page,setPage] = useState<SourceBlockSide>(), [error,setError] = useState("");
  const { editor,rect } = controls, text = blockLabels(locale), entries = blockActions(controls,locale);
  /** @param value - Menu command. @param side - Captured insertion boundary. */
  async function apply(value:string,side?:SourceBlockSide):Promise<void> {
    if (isMdInsertionSide(value)) { setPage(value); return; }
    const result = await applyMdBlockAction(controls,locale,value,side);
    if (result === "insert" && side) { insert({controls,side,value}); close(); }
    else if (result === "close") close();
    else if (result === "failed" || result === "stale") setError(text[result]);
  }
  const appearance = <BlockAppearance controls={controls} close={close} mobile={mobile}/>;
  if (mobile) return <QuireTaskPanel open title={page ? text[page] : text.menu} presentation="bottom"
    anchorEl={() => editor.element} portalTarget={portal ?? editor.element.ownerDocument.body} finalFocusEl={() => editor.element.querySelector<HTMLElement>('[contenteditable=true]')}
    canGoBack={!!page} onBack={() => setPage(undefined)} onOpenChange={value => { if (!value) close(); }}>
    {!page && appearance}
    <QuireActionDirectory actions={page ? mobileActionDirectory(blockInsertionItems(editor,locale,mentions)) : entries}
      layout={page ? "grid" : "list"} onActivate={value => apply(value,page)}/>
    {error && <p role="status">{error}</p>}
  </QuireTaskPanel>;
  return <QuireMenu open anchorPoint={{x:Math.max(8,rect.left - 36),y:rect.top + 28}} placement="left-start" width="232px"
    portalTarget={portal ?? editor.element.ownerDocument.body} ariaLabel={text.menu} initialFocus="menu" closeOnSelect={false}
    lang={locale} data-md-block-menu="" onOpenChange={value => { if (!value) close(); }}>
    {appearance}
    {mdInsertionSides.map(({side,icon}) => <QuireMenuSubmenu key={side} width="224px" trigger={text[side]}
      leading={<QuireIcon name={icon}/>}>
      <InsertionList target={{controls,side}} mentions={mentions} select={value => apply(value,side)}/>
    </QuireMenuSubmenu>)}
    {entries.slice(2).flatMap(entry => [
      ...(entry.value === "up" || entry.value === "cut" ? [<QuireMenuSeparator key={"separator-"+entry.value}/>] : []),
      <QuireMenuItem key={entry.value} value={entry.value} tone={entry.danger ? "danger" : "neutral"} disabled={!!entry.disabled}
        leading={<QuireIcon name={entry.icon}/>} onSelect={() => apply(entry.value)}>{entry.label}</QuireMenuItem>,
    ])}
    {error && <p role="status" className="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{error}</p>}
  </QuireMenu>;
}

/** @param props - Pinned block edge or empty source line. @returns Shared desktop insertion groups and icons. */
export function InsertionList({ target, mentions, select }: {
  target:MdBlockInsertionTarget; mentions:boolean; select(value:string):void;
}) {
  const { locale } = useMdControls();
  return <QuireScrollArea scrollbarVisibility="always" className="md-block-insert-scroll" data-md-block-insert-scroll="">
        {mdBlockInsertionGroups(target,locale,mentions).map(group => <QuireMenuGroup key={group.value} label={group.label}>
          {group.children?.map(item => <QuireMenuItem key={item.value} value={target.side + "-" + item.value} disabled={item.disabled}
            leading={<QuireIcon name={item.icon!} style={blockToneStyle(item.value)}/>} onSelect={() => select(item.value)}>
            {item.label}
          </QuireMenuItem>)}
        </QuireMenuGroup>)}
      </QuireScrollArea>;
}
