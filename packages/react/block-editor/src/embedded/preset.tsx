import { MindMapDialog as MindMap, FlowchartDialog as Flowchart, TextDiagramDialog as TextDiagram, WhiteboardDialog as Board, WhiteboardRename as Rename } from "@quirekit/graphic-dialogs-react";
import { lazy } from "react";
import { mountWhiteboardActions, createWhiteboardSceneRenderer } from "@quirekit/whiteboard-editor-react/preview";
import {
  createBlockSession, createBlockDocumentPreset,
  type BlockEditorObjectHosts, type BlockEditorOptions, type BlockEditorPresetOptions
} from "@quirekit/block-editor/controls";
import { openEmbeddedTask } from "./host";

const DataView = lazy(() => import("@quirekit/data-view-editor-react").then(m => ({default:m.DataViewDialog})));

/** @param extensions - This editor’s drawing preset. @returns Native dialog adapters. */
function hosts(extensions: BlockEditorPresetOptions["whiteboardExtensions"]): BlockEditorObjectHosts {
  return {
    mindMap: {open:(request,editor) => openEmbeddedTask(editor, request, (close,draft) => <MindMap owner={editor} request={draft} onClose={close}/>)},
    flowchart: {open:(request,editor) => openEmbeddedTask(editor, request, (close,draft) => <Flowchart request={draft} onClose={close}/>)},
    whiteboard: {
      open:(request,editor) => openEmbeddedTask(editor,request,(close,draft) => <Board {...(extensions && { extensions })} owner={editor} request={draft} onClose={close}/>),
      rename:(request,editor) => openEmbeddedTask(editor,request,(close,draft) => <Rename request={draft} onClose={close}/>),
      mountActions:mountWhiteboardActions,
      renderScene:(scene,editor) => createWhiteboardSceneRenderer(editor.view.dom.ownerDocument, extensions)(scene)
    },
    textDiagram: {open:(request,editor) => openEmbeddedTask(editor, request, (close,draft) => <TextDiagram ownerDocument={editor.view.dom.ownerDocument} request={draft} onClose={close}/>)},
    dataView: {open:(request,editor) => openEmbeddedTask(editor, request, (close,draft) => <DataView ownerDocument={editor.view.dom.ownerDocument} request={draft} onClose={close}/>)}
  };
}

/** @param options - Feature opt-outs and native dialog overrides. @returns Document profile and lazy React hosts. */
export function createBlockEditorPreset(options: BlockEditorPresetOptions = {}): ReturnType<typeof createBlockDocumentPreset> {
  return createBlockDocumentPreset(options,hosts(options.whiteboardExtensions));
}

/** @param options - Standalone document options. @returns Unmounted document session. */
export function createBlockEditor(options: BlockEditorOptions = {}) {
  return createBlockSession(options,createBlockEditorPreset);
}
