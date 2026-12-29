import type { SourceAnchor } from "@quirekit/msfe-core";
import { useEffect, useRef, useState } from "react";
import { QuireButton, QuireInput, QuireIcon, QuireListbox } from "@quirekit/ui-react";
import {
  createMdPeoplePicker, mdPeopleItems, startMdPeoplePicker, mdMentionSource, insertMdChoice, mdPeopleLabels,
} from "@quirekit/md-editor/controls";
import type { MdMention, MdMentionSource } from "@quirekit/md-editor";
import type { MdEditorProps } from "../../types";
import { useMdControls } from "../../controls/context";

/** @param item - Existing comment contact. @returns Markdown-compatible portable profile. */
function person(item: {id:string; label:string; url:string; description?:string | undefined}): MdMention {
  return {id:item.id, label:item.label, url:item.url, ...(item.description ? {description:item.description} : {})};
}

/** @param source - Existing string-based comment lookup. @returns Shared Markdown source with optional fields normalized. */
export function mdContactSource(source:MdEditorProps["mentions"]):MdMentionSource | undefined {
  if (!source) return;
  return typeof source === "function" ? async ({query}) => (await source(query)).map(person) : source.map(person);
}

/** @param props - Captured destination and product contacts. @returns Cancellable host-owned mention search. */
export function PeoplePicker({anchor,source,commit,documents = false,complete}: {
  anchor:SourceAnchor; source:MdMentionSource; commit?(source:string):void; documents?:boolean; complete?():void;
}) {
  const {editor,text} = useMdControls(), root = useRef<HTMLDivElement>(null);
  const labels = mdPeopleLabels(text,documents);
  const query = useRef(""), composing = useRef(false);
  const controller = useRef<ReturnType<typeof createMdPeoplePicker> | null>(null);
  const [state,publish] = useState<ReturnType<typeof createMdPeoplePicker>["state"]>(), [conflict,setConflict] = useState(false);
  /** Starts or retries using committed search text only. */
  function start(): void {
    if (editor && controller.current) setConflict(!startMdPeoplePicker(controller.current,editor,anchor,query.current));
  }
  useEffect(() => {
    if (!editor) return;
    const owner = createMdPeoplePicker(() => source);
    controller.current = owner;
    const unsubscribe = owner.subscribe(publish);
    const stop = editor.subscribeState({select: next => next, change: () => {
      if (editor.state.readOnly || !anchor.target()) { owner.cancel(); setConflict(true); }
    }});
    start();
    return () => { controller.current = null; unsubscribe(); stop(); owner.destroy(); };
  },[editor,anchor,source]);
  const items = state ? mdPeopleItems(state) : [];
  return <div ref={root} className="w-[320px] max-w-full flex flex-col gap-qk-inline p-qk-surface" onKeyDown={event => event.stopPropagation()}>
    <QuireInput width="100%" aria-label={labels.search} placeholder={labels.search} autoFocus leading={<QuireIcon name="search"/>}
      onValueChange={value => { query.current = value; if (!composing.current) controller.current?.updateQuery(value); }}
      onCompositionStart={() => { composing.current = true; controller.current?.setComposing(true); }}
      onCompositionEnd={() => { composing.current = false; controller.current?.setComposing(false); queueMicrotask(start); }}
      onKeyDown={event => {
        if (event.key !== "ArrowDown" || composing.current || !items.length) return;
        event.preventDefault(); root.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus();
      }}/>
    {conflict ? <p role="alert" className="m-0 text-qk-helper text-qk-text-secondary">{text.conflict}</p>
      : state?.phase === "loading" ? <p role="status" className="m-0 py-qk-surface text-qk-helper">{labels.loading}</p>
      : state?.phase === "error" ? <div className="flex flex-col gap-qk-inline">
        <p role="status" className="m-0 text-qk-helper">{labels.failed}</p>
        <QuireButton variant="outline" size="sm" onClick={start}>{text.retryPeople}</QuireButton>
      </div> : <QuireListbox label={labels.title} hideLabel items={items} empty={labels.empty} onSelect={id => {
        const item = state?.results.find(row => row.result.id === id)?.result.action;
        if (!item || !editor || !anchor.target()) { setConflict(true); return; }
        if (commit) {
          const markdown = mdMentionSource(item);
          if (markdown) commit(markdown); else setConflict(true);
        } else if (insertMdChoice(editor,anchor,item,documents)) {
          controller.current?.cancel(); complete?.();
        } else setConflict(true);
      }}/>}
  </div>;
}
