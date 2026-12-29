import { useMemo, useRef, useState } from "react";
import { QuireIconProvider, quireIconRegistry, QuireLocaleProvider, QuireThemeProvider, QuireButton, useQuireKitLocale } from "@quirekit/ui-react";
import { EditorWorkspaceDialog, useEditorTask } from "@quirekit/editor-ui-react";
import { commitWhiteboardEdit, whiteboardDraftsFor, whiteboardMessages, whiteboardErrorMessage } from "@quirekit/whiteboard-editor/controls";
import { WhiteboardEditor } from "./editor";
import type { WhiteboardDialogProps, WhiteboardEditorHandle } from "./types";

/** @param props - Mapped board and completion handler. @returns A full-sized, cancelable editing task. */
export function WhiteboardDialog({ request, owner, drafts, onClose, uploadPreview, ...rest }: WhiteboardDialogProps) {
  const scope = useMemo(() => drafts ?? (owner && whiteboardDraftsFor(owner, request)), [drafts, owner, request]);
  const inherited = useQuireKitLocale(), locale = rest.locale ?? inherited, text = whiteboardMessages(locale);
  const editor = useRef<WhiteboardEditorHandle>(null);
  const [dirty, setDirty] = useState(false), [confirm, setConfirm] = useState(false), [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const { busy, error, run } = useEditorTask(request);
  /** Closing an uninspected or unchanged source must never clear an existing checkpoint. */
  function cancel(): void {
    if (busy) return;
    if (dirty) { setConfirm(true); return; }
    request.release();
    onClose();
  }
  /** Only an explicit discard may remove the currently owned checkpoint. */
  function discard(): void {
    void run(async signal => {
      if (!await editor.current?.clearDraft()) throw new Error(text.draftClearFailed);
      signal.throwIfAborted();
      request.release();
      onClose();
    });
  }
  /** Save source and its matching rendered preview as one revision. */
  function save(): void {
    const board = editor.current;
    if (!board || pending || busy) return;
    void run(async signal => {
      try { await commitWhiteboardEdit(board,request,uploadPreview,signal); }
      catch (reason) { throw new Error(whiteboardErrorMessage(reason,locale)); }
      signal.throwIfAborted();
      request.release();
      onClose();
    });
  }
  const accept = <QuireButton variant="solid" color="primary" disabled={!ready || busy || pending} onClick={save}>
    {busy ? text.saving : confirm ? text.saveClose : text.save}
  </QuireButton>;
  return <QuireLocaleProvider locale={locale}><QuireThemeProvider theme={rest.theme} surface={false}><QuireIconProvider registry={quireIconRegistry}>
    <EditorWorkspaceDialog show className="qk-whiteboard-dialog" onClose={cancel} persistent={confirm} closeOnEsc={false}
      title={text.editBoard} size="max" busy={busy} error={error}
      footer={confirm ? <div className="qk-whiteboard-dialog__confirm" role="alert">
        <span>{text.closeWarning}</span>
        <div className="qk-whiteboard-dialog__choices">
          <QuireButton variant="ghost" disabled={busy} onClick={() => { setConfirm(false); editor.current?.focus(); }}>{text.continue}</QuireButton>
          <QuireButton variant="outline" disabled={busy} onClick={discard}>{text.discard}</QuireButton>
          {accept}
        </div>
      </div> : <>
        <QuireButton variant="ghost" disabled={busy} onClick={cancel}>{text.cancel}</QuireButton>
        {accept}
      </>}>
      <div className="qk-whiteboard-dialog__workspace">
        <WhiteboardEditor {...rest} drafts={scope} embedded document={request.document} height="min(72dvh, 900px)" ref={editor}
          readOnly={busy || confirm} onReady={() => setReady(true)} onChange={() => setDirty(true)} onDraftPending={setPending}/>
      </div>
    </EditorWorkspaceDialog>
  </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>;
}
