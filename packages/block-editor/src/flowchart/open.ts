import { readBlockTheme } from "../ui/theme";
import { openFlowchartDialog, readFlowEditorLocale } from "@quirekit/flow-editor";
import type { FlowchartOptions } from "@quirekit/extension-flowchart";


/** Product task shared by the insertion menu and object activation. */
export const openBlockFlowchartDialog: NonNullable<FlowchartOptions["open"]> = (request, editor) => {
  return openFlowchartDialog({ request, locale: readFlowEditorLocale(editor.view.dom), ownerDocument: editor.view.dom.ownerDocument, theme: readBlockTheme(editor.view.dom) });
};
