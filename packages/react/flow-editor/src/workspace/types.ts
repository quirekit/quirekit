import type { FlowNavigation } from "@quirekit/flow-editor/controls";
import type { FlowEditorProps } from "../types";
import type { EditorGraphWorkspaceScope } from "@quirekit/editor-ui-react";
import type { FlowchartEditor, FlowchartEditorState } from "@quirekit/flowchart-x6";
import type { FlowchartPoint } from "@quirekit/flowchart";

export type FlowScope = EditorGraphWorkspaceScope<FlowchartEditorState, FlowchartEditor> & { options: FlowEditorProps };
export type PanelProps = { scope: FlowScope; task: string; close: () => void };
export type WorkspaceProps = PanelProps & {
  navigation: FlowNavigation;
  closePanel: (key: keyof FlowNavigation) => void;
  title: string | undefined; header: boolean; point: FlowchartPoint | undefined; dismiss: () => void };
