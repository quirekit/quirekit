import { QuireIconProvider, quireIconRegistry } from "@quirekit/ui-react";
import { forwardRef, useEffect, useState } from "react";
import type { FlowchartEditorState } from "@quirekit/flowchart-x6";
import type { FlowchartPoint } from "@quirekit/flowchart";
import { createFlowEditor, applyFlowFormattingIntent, executeFlowAction, flowEditorAppearance, flowEditorToolbar, flowGridStyle, localizeFlowEntries, toggleFlowNavigation, type FlowNavigation } from "@quirekit/flow-editor/controls";
import { useGraphWorkspace } from "@quirekit/editor-ui-react";
import type { FlowEditorHandle, FlowEditorProps } from "./types";
import { Workspace } from "./workspace/workspace";

const panels = new Set(["library", "library-template", "library-component", "templates", "page-setup", "playback",
  "media-upload", "media-icons", "media-edit", "edit-members", "rich-text",
  "open-geometry", "open-replace-shape", "export-png", "export-svg"]);

/** @param props - Flowchart source and callbacks. @param ref - Native X6 controller. @returns Flowchart workspace. */
export const QuireFlowEditor = forwardRef<FlowEditorHandle, FlowEditorProps>(function QuireFlowEditor(props, ref) {
  const [navigation, setNavigation] = useState<FlowNavigation>({});
  const [task, setTask] = useState("");
  const [point, setPoint] = useState<FlowchartPoint>();
  useEffect(() => { setNavigation({}); }, [props.document]);
  useEffect(() => { setTask(""); setPoint(undefined); }, [props.document, props.readOnly, props.mode]);
  const workspace = useGraphWorkspace<FlowEditorProps["document"], FlowchartEditorState, FlowEditorHandle>({ ...props, header: true, readOnly: props.mode === "presentation" || !!props.readOnly }, ref, {
    name: en => en ? "Flowchart" : "流程图",
    create: async (options, theme) => {
      const owner = await createFlowEditor({
        ...options, theme,
        onContextMenu: next => { if (!options.signal.aborted) setPoint(next); },
        onImageEdit: () => { if (!options.signal.aborted) setTask("media-edit"); },
        onStateChange: state => {
          if (options.signal.aborted) return;
          // Panning only moves the grid. Keep the palette and toolbar out of this paint path.
          const canvas = options.container.closest<HTMLElement>(".qk-flow-editor__canvas");
          if (canvas) Object.assign(canvas.style, flowGridStyle(state));
          options.onStateChange(state);
        },
        onChange: count => {
          if (options.signal.aborted) return;
          setPoint(undefined); options.onChange(count);
        },
      });
      if (!options.signal.aborted) owner.fit();
      return owner;
    },
    appearance: (editor, theme) => editor.setAppearance(flowEditorAppearance(theme)),
    selection: state => JSON.stringify([state.selectedIds, state.selectedShapes, state.selectedStyle, state.selectionLocked,
      state.drawing, state.paintingFormat, state.formatKind]),
    tools: (state, disabled, en) => localizeFlowEntries(flowEditorToolbar(state, !disabled || state.readOnly || state.presenting), en ? "en" : "zh-CN"),
    readOnlyAction: value => ["library", "page-setup", "playback", "clipboard-copy", "select-all", "fit-selection"].includes(value)
      || value.startsWith("export-") || value.startsWith("view-"),
    execute: async (editor, value, payload, locale) => {
      const action = ["line", "arrows", "alignment", "object", "font"].includes(value) && typeof payload === "string" ? payload : value;
      const view = toggleFlowNavigation(navigation, action);
      if (view) {
        setNavigation(view);
        if (action === "view-search" && !view.search) editor.focus();
        return;
      }
      if (panels.has(action)) { setTask(previous => previous === action ? "" : action); return; }
      if (applyFlowFormattingIntent(editor, action, payload)) return;
      await executeFlowAction(editor, action, props.document.revision, locale);
      if (action !== "edit-text") editor.focus();
    },
    workspaceErrors: true,
    renderWorkspace: scope => <Workspace scope={{ ...scope, options: props }} task={task} point={point} title={props.title}
      navigation={navigation} closePanel={key => setNavigation(previous => ({ ...previous, [key]: false }))}
      header={props.header !== false} close={() => setTask("")} dismiss={() => setPoint(undefined)} />,
  });
  return <QuireIconProvider registry={quireIconRegistry}>{workspace}</QuireIconProvider>;
});
