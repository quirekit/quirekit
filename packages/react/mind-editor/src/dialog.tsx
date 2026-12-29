import { useMemo, useState } from "react";
import { EditorGraphDialog } from "@quirekit/editor-ui-react";
import type { MindMapEmbed } from "@quirekit/mind-map";
import { mindMapRecoveryFor, mindEditorTranslator, mindDialogActions, mindEditorError } from "@quirekit/mind-editor/controls";
import { QuireIconProvider, quireIconRegistry, useQuireKitLocale } from "@quirekit/ui-react";
import { MindFeedback } from "./files/feedback";
import { QuireMindEditor } from "./editor";
import type { MindEditorHandle, MindMapDialogProps } from "./types";

/** @param props - Document-owned edit request. @returns Native mind map authoring over one retained draft. */
export function MindMapDialog({request,onClose,uploadPreview,owner,recovery}: MindMapDialogProps) {
  const locale = useQuireKitLocale(), t = mindEditorTranslator(locale);
  const scope = useMemo(() => recovery ?? (owner && mindMapRecoveryFor(owner, request)), [owner, request, recovery]);
  const [pending, setPending] = useState(!!scope);
  return <QuireIconProvider registry={quireIconRegistry}><EditorGraphDialog<MindMapEmbed,MindEditorHandle> request={request} onClose={onClose} saveBlocked={pending}
    dialogClass="qk-mind-dialog" workspaceClass="qk-mind-dialog__workspace" {...mindDialogActions(t,uploadPreview)}
    finish={instance => instance?.finishRecovery()} failure={reason => mindEditorError(reason,locale)}
    feedback={(message,close,restoreFocus) => <MindFeedback t={t} message={message} close={close} title={t("saveFailed")} finalFocusEl={restoreFocus}/>}>
    {({onReady}) => <QuireMindEditor onReady={onReady} recovery={scope} onRecoveryPending={setPending} document={request.document.document} title={request.document.title} locale={locale}/>}
  </EditorGraphDialog></QuireIconProvider>;
}
