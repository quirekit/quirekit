import { useLayoutEffect, useSyncExternalStore, type RefObject } from "react";
import { QuireBlockHandle, QuireIcon, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";
import { createSourceBlockControls, type SourceBlockControls, type SourceInsertionControls } from "@quirekit/msfe-core";
import { blockLabels, mdBlockRail, mdBlockDragCursor, pinMdBlockMenu, type MdBlockInsertionRequest } from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";
import type { MdEditorProps } from "../../types";
import { EmptyEntry } from "./empty";
import { BlockMenu } from "./menu";

/** @returns A mount-local observer so moving over the document only renders the rail. */
export function createRail() {
  let snapshot: { controls: SourceBlockControls; open: boolean } | null = null;
  let empty: {controls:SourceInsertionControls; open:boolean} | null = null;
  const listeners = new Set<() => void>();
  /** @param value - Current legal hit. @param open - Hold the current block until dismissal. */
  function change(value: SourceBlockControls | null, open = !!snapshot?.open && !value?.dragging): void {
    if (!snapshot && !value) return;
    snapshot = value ? { controls: value, open } : null;
    listeners.forEach(notify => notify());
  }
  /** @param value - Native blank-line geometry. @param open - Keep the line pinned until the menu closes. */
  function insertionChange(value:SourceInsertionControls | null, open = !!empty?.open):void {
    if (!empty && !value) return;
    empty = value ? { controls:value, open } : null;
    listeners.forEach(notify => notify());
  }
  return { extension: createSourceBlockControls({ change, openMenu: value => change(value, true),
      insertionChange, openInsertionMenu:value => insertionChange(value,true) }),
    blank: () => empty, insertionChange, busy:() => !!empty?.open || !!snapshot?.open,
    read: () => snapshot, change,
    subscribe: (notify: () => void) => { listeners.add(notify); return () => listeners.delete(notify); } };
}

/** @param props - Lifetime scoped observer. @returns Controls in the shared document layer. */
export function BlockRail({ rail, layer, portal, mentions, insert }: {
  rail: ReturnType<typeof createRail>; layer: RefObject<HTMLElement | null>; portal: RefObject<HTMLElement | null>;
  mentions: MdEditorProps["mentionSource"]; insert(request: MdBlockInsertionRequest): void;
}) {
  const snapshot = useSyncExternalStore(rail.subscribe, rail.read, rail.read);
  const empty = useSyncExternalStore(rail.subscribe,rail.blank,rail.blank);
  if (!layer.current) return null;
  if (empty) return <EmptyEntry {...empty} layer={layer.current} portal={portal.current} mentions={mentions} insert={insert}
    change={value => rail.insertionChange(empty.controls,value)}/>;
  if (!snapshot) return null;
  const { controls } = snapshot;
  return <Handle {...snapshot} layer={layer.current} portal={portal.current} mentions={!!mentions} insert={insert}
    change={open => {
      if (!pinMdBlockMenu(controls, open)) return;
      rail.change(controls, open);
      if (!open) controls.focus();
    }}/>;
}

/** @param props - Validated block projection and layer coordinates. @returns A shared drag target, drop marker and command menu. */
function Handle({ controls, layer, portal, open, change, mentions, insert }: {
  controls: SourceBlockControls; layer: HTMLElement; portal: HTMLElement | null; open: boolean; change(value: boolean): void;
  mentions: boolean; insert(request: MdBlockInsertionRequest): void;
}) {
  const { locale, mobile } = useMdControls();
  const { dragging } = controls, text = blockLabels(locale);
  const rail = mdBlockRail(controls, layer), { badge } = rail;
  useLayoutEffect(() => mdBlockDragCursor(controls), [controls.editor, dragging]);
  return <div data-md-block-controls="" data-qk-not-prose="">
    {(open || dragging) && <div className="md-block-selection" style={rail.frame} />}
    {!dragging && <div className="md-block-rail" data-menu-open={open} style={rail.position}>
      <QuireTooltipRoot disabled={open} placement="top"><QuireTooltipTrigger asChild>
        <QuireBlockHandle label={text.handle} {...(badge.text ? { badge: badge.text } : {})} {...(badge.icon ? { icon: badge.icon } : {})}
          tone={rail.tone} aria-expanded={open} aria-haspopup="menu" data-md-block-handle=""
          onPointerDown={event => controls.press(event.nativeEvent)} onContextMenu={event => { event.preventDefault(); change(true); }}
          onKeyDown={event => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); change(true); } }}/>
      </QuireTooltipTrigger><QuireTooltipContent content={text.hint}/></QuireTooltipRoot>
    </div>}
    {open && !dragging && <BlockMenu controls={controls} close={() => change(false)} mobile={mobile}
      portal={portal} mentions={mentions} insert={insert}/>}
    {rail.ghost && <div className="md-block-ghost qk-layout-row" data-md-block-ghost="" style={rail.ghost}>
      <QuireIcon name="gripVertical" size={16}/><span>{rail.summary}</span>
    </div>}
    {rail.drop && <div className="md-block-drop" data-md-block-drop="" style={rail.drop} />}
  </div>;
}
