import { EditorGraphDialog } from "@quirekit/editor-ui-react";
import type { FlowchartEmbed } from "@quirekit/flowchart";
import { flowDialogActions, flowEditorFailure } from "@quirekit/flow-editor/controls";
import { QuireIconProvider, quireIconRegistry, useQuireKitLocale } from "@quirekit/ui-react";
import { QuireFlowEditor } from "./editor";
import type { FlowEditorHandle, FlowchartDialogProps } from "./types";

/** @param props - Source-bound flowchart and optional host storage. @returns An editable draft with an atomic preview. */
export function FlowchartDialog({request,onClose,libraryStore,uploadPreview}: FlowchartDialogProps) {
  const locale = useQuireKitLocale();
  return <QuireIconProvider registry={quireIconRegistry}><EditorGraphDialog<FlowchartEmbed,FlowEditorHandle> request={request} onClose={onClose}
    dialogClass="qk-flow-dialog" workspaceClass="qk-flow-dialog__workspace" failure={reason => flowEditorFailure(locale,reason)}
    {...flowDialogActions(locale,uploadPreview)}>
    {({onReady}) => <QuireFlowEditor onReady={onReady} document={request.document.document} title={request.document.title} locale={locale}
      {...libraryStore && {libraryStore}}/>}
  </EditorGraphDialog></QuireIconProvider>;
}
