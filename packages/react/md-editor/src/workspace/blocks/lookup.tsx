import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { MdMentionSource } from "@quirekit/md-editor";
import { mdCommentLookup, mdPickerTriggers, mdToolbarBottom, type MdMentionSession } from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";
import type { MdEditorProps } from "../../types";
import { mdContactSource, PeoplePicker } from "./people";
import { useMdCaretPopup } from "./caret";

/**
 * @param props - Editor-level contact or document providers.
 * @param busy - A different task already owns the editing session.
 * @returns Shared native typing observers and one disposable source anchor.
 */
export function useMdLookup(props:MdEditorProps,busy:boolean) {
  const contacts = useMemo(() => props.mentionSource ?? mdContactSource(props.mentions),[props.mentionSource,props.mentions]);
  const comments = useMemo(() => props.mentionSource ? mdCommentLookup(props.mentionSource) : props.mentions,[props.mentionSource,props.mentions]);
  const documents = props.documentLinks?.search;
  const [session,setSession] = useState<MdMentionSession>();
  const allowed = useRef({contacts,documents,busy,session});
  const [triggers] = useState(() => mdPickerTriggers(!!contacts,!!documents,kind => {
    const current = allowed.current;
    return !!(kind === "document" ? current.documents : current.contacts) && !current.busy && !current.session;
  },setSession));
  const source = session?.kind === "document" ? documents : contacts;
  useLayoutEffect(() => {
    allowed.current = {contacts,documents,busy,session};
    if (session && (busy || !source)) setSession(undefined);
  });
  useLayoutEffect(() => () => session?.anchor.release(),[session]);
  return { contacts, comments, triggers, session, source, close:() => setSession(undefined) };
}

/**
 * @param props - Shared picker source, mapped native trigger and document origin.
 * @returns Panel tethered to the line which received the committed trigger.
 */
export function MdLookup({ session,source,layer,toolbar,dismiss }: {
  session:MdMentionSession; source:MdMentionSource; layer:RefObject<HTMLElement | null>;
  toolbar:RefObject<HTMLElement | null> | null; dismiss():void;
}) {
  const {editor,text} = useMdControls(), documents = session.kind === "document";
  /** Return focus only while the editor still belongs to the original document. */
  function close():void {
    dismiss();
    editor?.element.ownerDocument.defaultView?.requestAnimationFrame(() => { if (!editor.scope.disposed) editor.focus(); });
  }
  const {surface,side,style,ready} = useMdCaretPopup(layer,{
    element:() => editor!.element,revision:() => session,
    line:() => ({left:session.point.x,top:session.point.y - session.point.height,height:session.point.height}),
    chromeBottom:() => mdToolbarBottom(toolbar?.current),scroller:".md-mention-menu__body",dismiss:close,
    cap:() => (editor!.element.ownerDocument.defaultView?.innerHeight ?? 0) * 0.6,
  },session);
  useLayoutEffect(() => {
    if (ready) surface.current?.querySelector("input")?.focus({preventScroll:true});
  },[ready,surface]);
  return <div ref={surface} className="md-mention-menu qk-popover__content qk-popover__content--border-subtle"
    role="dialog" aria-label={documents ? text.documentLink : text.mention} data-side={side} style={style}
    data-md-mention-menu="" data-qk-not-prose="" onKeyDownCapture={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing || event.keyCode === 229) return;
      event.preventDefault(); event.stopPropagation(); close();
    }} onBlur={event => {if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) close();}}>
    <div className="md-mention-menu__body">
      <PeoplePicker anchor={session.anchor} source={source} documents={documents} complete={close}/>
    </div>
  </div>;
}
