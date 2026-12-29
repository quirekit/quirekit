import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef, type RefObject } from "react";
import { QuireCommandList, QuireIcon, QuireScrollArea } from "@quirekit/ui-react";
import {
  blockToneStyle, chooseMdEntry, createMdSlashTrigger, mdEntryLabels, mdSlashCap, mdSlashItems, mdToolbarBottom,
  type MdBlockInsertionRequest, type MdSlashSession,
} from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";
import { useMdCaretPopup } from "./caret";

/**
 * @param enabled - Whether source input is currently allowed to start a query.
 * @returns Native trigger that only re-renders its own surface during input.
 */
export function useMdSlash(enabled:() => boolean) {
  const allowed = useRef(enabled);
  const [owner] = useState(() => {
    const listeners = new Set<() => void>(), list:{current:ComponentRef<typeof QuireCommandList> | null} = {current:null};
    let query:MdSlashSession | null = null;
    const native = createMdSlashTrigger({
      enabled:() => allowed.current(), keydown:event => list.current?.handleKeydown(event) ?? false,
      change:next => { query = next; listeners.forEach(notify => notify()); },
    });
    return { ...native, list, read:() => query,
      subscribe:(notify:() => void) => { listeners.add(notify); return () => listeners.delete(notify); } };
  });
  useLayoutEffect(() => { allowed.current = enabled; if (!enabled()) owner.dismiss(); });
  return owner;
}

/** @param props - Isolated source owner, insertion task route and document chrome. @returns One query surface when typing a slash. */
export function SlashMenu(props:{
  owner:ReturnType<typeof useMdSlash>; insert(request:MdBlockInsertionRequest):void;
  layer:RefObject<HTMLElement | null>; toolbar:RefObject<HTMLElement | null> | null; mentions:boolean;
}) {
  const { owner } = props;
  const session = useSyncExternalStore(owner.subscribe,owner.read,owner.read);
  return session && <Commands {...props} session={session}/>;
}

/** @param props - Active, bounded slash query with its own native keyboard owner. @returns Filtered insertion command list. */
function Commands({ session, owner, insert, layer, toolbar, mentions }: Parameters<typeof SlashMenu>[0] & {session:MdSlashSession}) {
  const { locale } = useMdControls(), labels = mdEntryLabels(locale), { controls } = session;
  const items = useMemo(() => mdSlashItems(session,locale,mentions),[session,locale,mentions]);
  const { surface, side, style } = useMdCaretPopup(layer,{
    element: () => controls.editor.element, line:() => controls.rect, revision:() => session.query,
    chromeBottom:() => mdToolbarBottom(toolbar?.current), scroller:".md-slash-viewport", dismiss:owner.dismiss,
    cap:() => mdSlashCap(controls.editor.element),
  },items);
  /** @param value - A command belonging to the active, filtered catalog. */
  function select(value:string):void {
    if (!items.some(entry => entry.key === value)) return;
    const action = chooseMdEntry({controls,side:"replace"},locale,value);
    if (action === "conflict") return;
    if (action !== "close") insert(action);
    owner.dismiss();
  }
  return <div ref={surface} className="md-slash-menu qk-popover__content qk-popover__content--border-subtle"
    data-side={side} style={style} data-md-slash-menu="" data-qk-not-prose="" onPointerDown={event => event.preventDefault()}>
    <QuireScrollArea scrollbarVisibility="always" viewportClass="md-slash-viewport">
      <QuireCommandList ref={owner.list} label={labels.menu} items={items} focusOwner={session.input} onSelect={select}
        renderLeading={({index}) => items[index]?.icon && <QuireIcon name={items[index]!.icon!} style={blockToneStyle(items[index]!.key)}/>}/>
      {!items.length && <p role="status" className="m-0 p-qk-surface text-qk-helper text-qk-text-secondary">{labels.empty}</p>}
    </QuireScrollArea>
  </div>;
}
