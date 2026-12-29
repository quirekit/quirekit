import { useEffect, useState } from "react";
import { renameWhiteboard, whiteboardErrorMessage, whiteboardMessages, whiteboardNameLimit } from "@quirekit/whiteboard-editor/controls";
import { useEditorTask } from "@quirekit/editor-ui-react";
import { QuireIconProvider, quireIconRegistry, QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireInput, QuireLocaleProvider,
  QuireThemeProvider, useQuireKitLocale } from "@quirekit/ui-react";
import type { WhiteboardRenameProps } from "./types";

/** @param props - Original board and the target owner's close handler. @returns A title-only task with no drawing runtime. */
export function WhiteboardRename({request, onClose, theme, locale}: WhiteboardRenameProps) {
  const inherited = useQuireKitLocale(), language = locale ?? inherited;
  const text = whiteboardMessages(language);
  const {busy,error,run} = useEditorTask(request);
  const [name,setName] = useState(request.document.title);
  useEffect(() => setName(request.document.title), [request]);

  /** Prevent double submission and disregard receipts if the host opens another board. */
  function save(): void {
    void run(async signal => {
      try { await renameWhiteboard(request,name); }
      catch (reason) { throw new Error(whiteboardErrorMessage(reason,language)); }
      if (!signal.aborted) onClose();
    });
  }

  return <QuireLocaleProvider locale={language}><QuireThemeProvider theme={theme}><QuireIconProvider registry={quireIconRegistry}>
    <QuireDialogRoot open closeOnInteractOutside={false} onOpenChange={shown => { if (!shown && !busy) onClose(); }}>
      <QuireDialogContent as="form" title={text.renameBoard} size="mini" height="auto" className="qk-whiteboard-rename"
        data-qk-not-prose="" busy={busy} showClose={!busy} errorText={error}
        onSubmit={event => { event.preventDefault(); save(); }}
        footer={<>
          <QuireButton type="button" variant="ghost" disabled={busy} onClick={onClose}>{text.cancel}</QuireButton>
          <QuireButton type="submit" variant="solid" color="primary" disabled={busy}>{text.saveName}</QuireButton>
        </>}>
        <QuireField label={text.name}>{({controlProps}) => <QuireInput {...controlProps} aria-label={text.name}
          autoFocus disabled={busy} maxLength={whiteboardNameLimit} value={name} onValueChange={setName}/>}</QuireField>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>;
}
