import { useRef, useState } from "react";
import { commitEditorGraph } from "@quirekit/editor-ui/controls";
import { QuireButton, defaultTheme, useQuireKitTheme } from "@quirekit/ui-react";
import { useEditorTask } from "../../surface/task";
import { EditorWorkspaceDialog } from "../dialogs";
import type { EditorGraphDialogProps, EmbeddedGraphEngine } from "./types";

/** @param props - Source-bound graph editor and host. @returns Guarded graph workspace. */
export function EditorGraphDialog<Source, Engine extends EmbeddedGraphEngine>(props: EditorGraphDialogProps<Source,Engine>) {
  const {request,text,workspaceClass,dialogClass,prepare,children,onClose,saveBlocked,preserveSelection,finish,failure,feedback} = props;
  const theme = useQuireKitTheme() ?? defaultTheme;
  const root = useRef<HTMLDivElement>(null);
  const [engine, ready] = useState<Engine>();
  const [frozen, freeze] = useState(false);
  const {busy, error, clearError, run} = useEditorTask(request);
  const message = error && failure ? failure(error) : error;
  /** @returns The current input target after the editor reclaims focus. */
  function restore() {
    if (!root.current?.isConnected) return null;
    engine?.focus?.();
    return root.current.ownerDocument.activeElement as HTMLElement | null;
  }
  /** @param signal - Request ownership, retained until draft cleanup completes. */
  function close(signal: AbortSignal): void {
    signal.throwIfAborted();
    request.release();
    onClose();
  }
  /** Only deliberate closure may discard the editor's recoverable checkpoint. */
  function cancel() {
    if (!busy) void run(async signal => {
      if (finish) await finish(engine);
      close(signal);
    });
  }
  /** Keep source input active until its native editor has flushed the latest text. */
  function save() {
    const owner = root.current?.ownerDocument;
    if (!owner || !engine || busy || saveBlocked) return;
    void run(async signal => {
      const result = await commitEditorGraph({engine,request,owner,background:theme.color.surface.page,
        prepare,signal,freeze,preserveSelection,accepted:finish && (() => finish(engine))});
      if (result !== "saved") throw new Error(text[result]);
      close(signal);
    });
  }
  return <EditorWorkspaceDialog show className={dialogClass} title={text.title} size="max" closeOnEsc={false}
    busy={busy} error={feedback ? "" : message} onClose={cancel}
    footer={<>
      <QuireButton variant="ghost" disabled={busy} onClick={cancel}>{text.cancel}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={!engine || busy || saveBlocked}
        onPointerDown={event => event.preventDefault()} onClick={event => { event.stopPropagation(); save(); }}>
        {busy ? text.saving : text.save}
      </QuireButton>
    </>}>
    <div ref={root} className={workspaceClass}>{children({onReady:ready,readOnly:frozen})}</div>
    {feedback?.(message,clearError,restore)}
  </EditorWorkspaceDialog>;
}
