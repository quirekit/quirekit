import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MsfeEditor, MsfeTarget, SourceBlockSide } from "@quirekit/msfe-core";
import { useMsfeState } from "@quirekit/msfe-react";
import {
  createMdInsertionSession, insertionIconTone, type MdBlockInsertionRequest, type MdBlockInsertionTarget,
} from "@quirekit/md-editor/controls";
import { QuireActionDirectory, QuireButton, QuireCalendar, QuireEmojiPicker, QuireIcon, QuireTaskPanel } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";
import { DestinationFields, useDestination } from "./destination";
import { PeoplePicker } from "../workspace/blocks/people";
import type { MdEditorProps } from "../types";

/** @param props - Captured source and installed task openers. @returns One mobile sheet with nested picker pages. */
export function MobileInsertion({ editor,mentions,insert,execute,close,target,entry,initial,onSurface }: {
  editor:MsfeEditor; mentions:MdEditorProps["mentionSource"]; insert(request:MdBlockInsertionRequest):void;
  initial?:"image" | undefined; onSurface?:(node:HTMLElement | null) => void;
  target?:MdBlockInsertionTarget; entry?:() => HTMLElement | null;
  execute?(value:string,target?:MsfeTarget):boolean; close():void;
}) {
  const initialTarget = useRef(target);
  const {locale,text,overlay} = useMdControls();
  const [owner,mount] = useState<ReturnType<typeof createMdInsertionSession>>();
  const [side,setSide] = useState<SourceBlockSide>(), [query,setQuery] = useState(""), [error,setError] = useState("");
  const [page,setPage] = useState<"date" | "emoji" | "mention" | "image" | undefined>(initial), [open,setOpen] = useState(true);
  const completed = useRef(false);
  const pending = useRef<(() => void) | undefined>(undefined), destination = useDestination();
  const state = useMsfeState(editor,{select: next => next});
  useLayoutEffect(() => {
    const current = createMdInsertionSession(editor,initialTarget.current);
    mount(current);
    return () => { pending.current = undefined; current.release(); };
  },[editor]);
  useLayoutEffect(() => { if (owner && !owner.active()) setOpen(false); },[owner,state]);
  const directory = useMemo(() => owner?.directory(locale,!!mentions,side),[owner,state,mentions,locale,side]);
  const matches = useMemo(() => directory?.matches(query),[directory,query]);
  if (!owner || !directory) return null;

  /** @param reason - Localized commit failure, absent when one transaction was accepted. */
  function finish(reason:"conflict" | "rejected" | "invalidUrl" | undefined):void {
    if (reason) setError(text[reason]); else { completed.current = true; setOpen(false); }
  }
  /** @param value - Original installed action identity, including any plugin contribution. */
  function activate(value:string):void {
    if (!owner || !directory?.actions.some(action => action.value === value && !action.disabled)) return;
    const result = owner.activate(value,locale,side);
    if ("page" in result) { setPage(result.page); setError(""); return; }
    if ("result" in result) { finish(result.result); return; }
    // Wait for the physical sheet to exit before the next task owns keyboard focus.
    pending.current = () => {
      if (!owner.active()) return;
      if (result.boundary) insert({...result.boundary,value});
      else execute?.(value,result.selection);
    };
    setOpen(false);
  }
  /** @param next - Choose one adjacent edge, or return to the original caret. */
  function choose(next?:SourceBlockSide):void {
    if (!owner?.chooseSide(next)) { setError(text.conflict); return; }
    setSide(next); setQuery(""); setError("");
  }
  /** @returns Input after a commit, otherwise the button that opened the task. */
  function finalFocus() {
    const content = editor.element.querySelector<HTMLElement>('[contenteditable=true]');
    const trigger = entry?.();
    return completed.current ? content : trigger?.matches("button") ? trigger : trigger?.querySelector("button") ?? content;
  }
  const title = page ? text[page] : side ? directory.labels[side] : text.insert;
  return <QuireTaskPanel title={title} open={open} onOpenChange={setOpen} presentation="bottom" maxHeight="min(76dvh, 640px)"
    anchorEl={entry ?? (() => editor.element)} finalFocusEl={finalFocus} portalTarget={overlay?.current ?? "body"}
    restoreFocus={!pending.current} canGoBack={!!side || !!page}
    onBack={() => { if (page) { setPage(undefined); setError(""); } else choose(); }}
    onContentElementChange={element => {
      onSurface?.(element);
      if (element || open) return;
      const task = pending.current;
      pending.current = undefined;
      queueMicrotask(() => { task?.(); close(); });
    }}
    footer={page === "image" && <QuireButton color="primary"
      onClick={() => finish(owner.image(destination.url,destination.label,destination.title))}>{text.confirm}</QuireButton>}>
    {!page && !side && <>
      {directory.hint && <p role="status" className="m-0 mb-qk-inline qk-type-helper text-qk-text-secondary">{directory.hint}</p>}
      {directory.adjacentReady && <div className="md-insertion-boundaries qk-layout-field">
        {(["before","after"] as const).map(location => <QuireButton key={location} variant="outline" className="md-insertion-boundary"
          leading={<QuireIcon name={location === "before" ? "moveUp" : "moveDown"}/>} onClick={() => choose(location)}>
          {directory.labels[location]}
        </QuireButton>)}
      </div>}
    </>}
    <div hidden={!!page} data-md-mobile-directory="">
      <QuireActionDirectory query={query} onQueryChange={setQuery} actions={directory.actions} layout="grid" searchable
        searchPlaceholder={text.insertionSearch} filter={entry => !!matches?.has(entry.value)} onActivate={activate}
        renderIcon={entry => entry.icon && <QuireIcon name={entry.icon} size={20} className={"md-insertion-icon--"+insertionIconTone(entry.value)}/>}/>
    </div>
    {page === "date" && <QuireCalendar label={text.date} onValueChange={value => { if (typeof value === "string") finish(owner.commit(value)); }}/>}
    {page === "emoji" && <QuireEmojiPicker onSelect={entry => finish(owner.commit(entry.value))}/>}
    {page === "mention" && mentions && owner.anchor && <PeoplePicker anchor={owner.anchor} source={mentions} commit={source => finish(owner.commit(source))}/>}
    {page === "image" && <DestinationFields value={destination}/>}
    {error && <p role="alert" className="text-qk-danger-text">{error}</p>}
  </QuireTaskPanel>;
}
