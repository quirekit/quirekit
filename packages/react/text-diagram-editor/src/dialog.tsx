import { useRef } from "react";
import { textDiagramMessages, type DiagramSourceEditor } from "@quirekit/text-diagram-editor/controls";
import { EditorWorkspaceDialog } from "@quirekit/editor-ui-react";
import { QuireIconProvider, quireIconRegistry, QuireLocaleProvider, QuireThemeProvider, useQuireKitLocale } from "@quirekit/ui-react";
import { DiagramWorkspace } from "./editor";
import type { TextDiagramDialogProps } from "./types";

/** @param props - A mapped diagram target and optional syntax extensions. @returns Shared text diagram authoring. */
export function TextDiagramDialog({onClose,theme,...props}: TextDiagramDialogProps) {
  const inherited = useQuireKitLocale();
  const locale = props.locale ?? inherited;
  const source = useRef<DiagramSourceEditor>(null);
  /** Release the source selection before returning focus. */
  function close() { props.request.release(); onClose(); }
  const workspace = <QuireThemeProvider theme={theme} surface={false}><QuireIconProvider registry={quireIconRegistry}>
    <EditorWorkspaceDialog show size="max" title={textDiagramMessages(locale).title} onClose={close}
      className="qk-text-diagram-dialog" popupAttributes={{"data-qk-not-prose":""}} themeRoot={props.ownerDocument?.body}
      onEscapeKeyDown={event => source.current?.handleEscape(event)}>
      <DiagramWorkspace {...props} source={source} onSaved={close} onCancel={close}/>
    </EditorWorkspaceDialog>
  </QuireIconProvider></QuireThemeProvider>;
  return locale !== inherited ? <QuireLocaleProvider locale={locale}>{workspace}</QuireLocaleProvider> : workspace;
}
