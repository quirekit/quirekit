import { TextDiagramTask } from "../workspace/graphics";
import { Surface } from "./surface";
import { useEffect, useId, useRef, useState } from "react";
import { MathTask } from "./math";
import { DestinationFields, useDestination } from "./destination";
import { QuireButton } from "@quirekit/ui-react";
import { ShortcutReference } from "./shortcuts";
import { useMsfeState } from "@quirekit/msfe-react";
import { mdUploadImageTypes, uploadMdDialogImage, mdDestinationStatus, saveMdDestination, removeMdLink, type MdDialogIntent } from "@quirekit/md-editor/controls";
import { useMdControls } from "../controls/context";
import type { MdTask } from "../types";

/** @param props - Active task and completion callback. @returns The selected task body. */
export function EditorTask({ task, close, comments = false, blockMenu = true }: {
  task: MdTask; close: () => void; comments?: boolean; blockMenu?: boolean;
}) {
  if (task.kind === "edit" && (task.draft.kind === "mermaid" || task.draft.kind === "textDiagram")) return <TextDiagramTask draft={task.draft} close={close} />;
  if (task.kind === "edit" && (task.draft.kind === "inlineMath" || task.draft.kind === "displayMath")) return <MathTask draft={task.draft} close={close}/>;
  if (task.kind === "edit") return <Draft draft={task.draft} close={close} />;
  return <ShortcutReference comments={comments} blockMenu={blockMenu} close={close} />;
}

/** @param props - Captured link or image source. @returns Validated fields with one canonical transaction. */
function Draft({ draft, close }: { draft: MdDialogIntent; close: () => void }) {
  const { text, editor, images, documents } = useMdControls();
  const destination = useDestination(draft), {label,setLabel,url,setUrl,title} = destination;
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null), uploads = useRef<AbortController | null>(null);
  useEffect(() => () => uploads.current?.abort(), []);
  const image = draft.kind === "image", link = draft.kind === "link";
  const addressId = useId(), formId = useId();
  useMsfeState(editor!,{select:next => next});
  const status = mdDestinationStatus(editor!,draft,url,label,title);
  const disabled = busy || !status.canSubmit;
  const name = link ? draft.existing ? text.editLink : text.insertLink : text[draft.kind];
  /** @param input - User-selected local file. The result remains editable until confirmed. */
  async function upload(input:HTMLInputElement):Promise<void> {
    const selected = input.files?.[0];
    input.value = "";
    if (!selected || !images || busy) return;
    const controller = new AbortController();
    uploads.current = controller;
    setBusy(true); setError("");
    try {
      const result = await uploadMdDialogImage(images,selected,controller.signal);
      if (controller.signal.aborted) return;
      setUrl(result.url); setLabel(current => current.trim() ? current : result.label);
    } catch { if (!controller.signal.aborted) setError(text.uploadImageFailed); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  /** @param remove - Remove a link wrapper while retaining the original text and formatting. */
  function commit(remove = false): void {
    const target = draft.anchor.target();
    if (!target || !editor || editor.state.readOnly) { setError(text.conflict); return; }
    if (busy || (!remove && disabled)) return;
    if (remove) {
      if (editor.run(removeMdLink(), target).ok) close(); else setError(text.rejected);
      return;
    }
    const reason = saveMdDestination(editor,draft,url,label,title);
    if (reason) setError(text[reason]); else close();
  }
  return <Surface title={name} close={close} initialFocus={() => editor?.element.ownerDocument.getElementById(addressId) ?? null}
    error={status.unavailable ? text.conflict : error} size={link && documents ? "medium":"small"}
    footer={<div className={link ? "md-link-actions qk-layout-row":"qk-layout-row"}>
    {link && draft.existing && <QuireButton variant="text" disabled={status.unavailable} onClick={() => commit(true)}>{text.removeLink}</QuireButton>}
    {link && <span className="md-link-actions__spacer"/>}
    <QuireButton variant="text" onClick={close}>{text.cancel}</QuireButton>
    <QuireButton type="submit" form={formId} color="primary" variant="solid" disabled={disabled}>
      {link ? draft.existing ? text.apply : text.insert : text.confirm}
    </QuireButton>
  </div>}>
    <form id={formId} noValidate={link} onSubmit={event => { event.preventDefault(); commit(); }}>
      <DestinationFields value={destination} draft={draft} addressId={addressId} status={status}/>
      {image && images && <div className="mt-qk-group">
        <input type="file" ref={file} className="hidden" accept={mdUploadImageTypes.join(",")} onChange={event => void upload(event.currentTarget)}/>
        <QuireButton variant="outline" busy={busy} disabled={status.unavailable} onClick={() => file.current?.click()}>{busy ? text.uploadingImage : text.uploadImage}</QuireButton>
      </div>}
    </form>
  </Surface>;
}
