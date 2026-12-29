import { useEffect, useRef, useState } from "react";
import { QuireCalendar, QuireEmojiPicker, QuireTaskPanel } from "@quirekit/ui-react";
import {
  createBlockInsertionWriter, restoreMdInput, mdBlockDialog, openBlockWorkspace, type MdBlockInsertionRequest,
  type MdBlockInsertionWriter, type MdGraphicAdapters, type MdDialogIntent,
} from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";
import type { MdEditorProps } from "../../types";
import { EditorTask } from "../../toolbar/tasks";
import { PeoplePicker } from "./people";

/** @param props - Pinned, revision-checked insertion. @returns The requested native parameters without a placeholder in Markdown. */
export function BlockInsertion({request,host,mentions,close}: {
  request:MdBlockInsertionRequest; host:MdGraphicAdapters; mentions:MdEditorProps["mentionSource"]; close():void;
}) {
  const {text,locale} = useMdControls(), {value,controls:{editor}} = request;
  const [writer,setWriter] = useState<MdBlockInsertionWriter>(), [draft,setDraft] = useState<MdDialogIntent>();
  const [error,setError] = useState(false), latest = useRef({close,locale});
  useEffect(() => { latest.current = {close,locale}; });
  useEffect(() => {
    let active = true;
    /** Guard against a native dialog release during a strict-mode cleanup. */
    function done(): void {
      if (!active) return;
      active = false;
      latest.current.close();
      restoreMdInput(editor);
    }
    const current = createBlockInsertionWriter(request);
    if (!current) { done(); return; }
    setWriter(current);
    setDraft(mdBlockDialog(value,current,latest.current.locale));
    const native = openBlockWorkspace(value,editor,current,done,host);
    return () => { active = false; current.release(); native?.close(); };
  },[request,editor,host,value]);
  /** Reclaim source focus after the dialog releases its own keyboard scope. */
  function finish(): void {
    close();
    restoreMdInput(editor);
  }
  if (!writer) return null;
  if (draft) return <EditorTask task={{kind:"edit",draft}} close={finish}/>;
  if (value !== "date" && value !== "emoji" && value !== "mention") return null;
  /** @param source - Complete canonical payload from the chosen picker. */
  function commit(source:string):void {
    if (writer?.commit(source)) finish(); else setError(true);
  }
  return <QuireTaskPanel open width="auto" anchorEl={() => editor.element} title={text[value]} onOpenChange={open => { if (!open) finish(); }}>
    <div onKeyDown={event => event.stopPropagation()}>
      {value === "date" && <QuireCalendar label={text.date} density="compact" onValueChange={date => { if (typeof date === "string") commit(date); }}/>}
      {value === "emoji" && <QuireEmojiPicker onSelect={entry => commit(entry.value)}/>}
      {value === "mention" && mentions && <PeoplePicker anchor={writer.anchor} source={mentions} commit={commit}/>}
    </div>
    {error && <p role="alert" className="m-0 p-qk-surface text-qk-helper">{text.conflict}</p>}
  </QuireTaskPanel>;
}
