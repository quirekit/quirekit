import { ownGraphicRequest, FlowchartDialog as Flow, MindMapDialog as Mind, WhiteboardDialog as Board, WhiteboardRename as Rename, TextDiagramDialog as Diagram } from "@quirekit/graphic-dialogs-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ReactComponentViewRenderer } from "@quirekit/msfe-react";
import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { mdWhiteboardExtensions, mdDiagramLanguages, mdDiagramPreviewUpload, mdDiagramRequest,
  type MdDialogIntent, type MdGraphicAdapters, type MsfeDataViewSurface } from "@quirekit/md-editor/controls";
import { useMdControls } from "../controls/context";
import type { MdGraphicTask } from "../types";

const Table = lazy(() => import("@quirekit/data-view-editor-react").then(m => ({ default: m.DataViewDialog })));
const Inline = lazy(() => import("@quirekit/data-view-editor-react").then(m => ({ default: m.DataViewInline })));

/** @param props - Source-backed multi-view data. @returns Inline edits with the parent editor's history. */
function Data({ view }: { view: MsfeDataViewSurface }) {
  const { locale } = useMdControls();
  return <figure className="md-data-view" data-qk-data-view="inline" data-qk-not-prose aria-label={locale === "en" ? "Database" : "多维表格"} tabIndex={-1}>
    <Suspense><Inline value={view.dataView} readOnly={view.readOnly} commit={view.commit} undo={view.undo} redo={view.redo} /></Suspense>
  </figure>;
}

/** @returns Stable native callbacks for both inserted and existing source objects. */
export function useGraphics() {
  const [task, setTask] = useState<MdGraphicTask>();
  const active = useRef<MdGraphicTask | undefined>(undefined);
  useEffect(() => () => {
    const previous = active.current;
    active.current = undefined;
    previous?.request.release();
  }, []);
  /** @param current - Only the active draft can dismiss its own dialog. */
  function dismiss(current: MdGraphicTask) {
    if (active.current !== current) return;
    active.current = undefined;
    current.request.release();
    setTask(undefined);
  }
  const host = useMemo<MdGraphicAdapters>(() => {
    /** @param next - Captured target. @returns Conditional close handle retained by MSFE. */
    function open(next: MdGraphicTask) {
      const previous = active.current;
      active.current = next;
      previous?.request.release();
      setTask(next);
      return { close: () => dismiss(next) };
    }
    return {
      render: ReactComponentViewRenderer(Data), flowchart: request => open({ kind: "flowchart", request:ownGraphicRequest(request) }),
      mindMap: request => open({ kind: "mindMap", request:ownGraphicRequest(request) }), dataView: request => open({ kind: "dataView", request:ownGraphicRequest(request) }),
      whiteboard: request => open({ kind: "whiteboard", request:ownGraphicRequest(request) }), rename: request => open({ kind: "rename", request:ownGraphicRequest(request) }),
    };
  }, []);
  return { host, busy: !!task, surface: task && <Graphic task={task} close={() => dismiss(task)} /> };
}

/** @param props - Native host request. @returns A lazily loaded, transaction-bound workspace. */
function Graphic({ task, close }: { task: MdGraphicTask; close: () => void }) {
  const { editor, locale } = useMdControls(), ready = useMenuTaskReady();
  if (!editor || !ready) return null;
  const uploadPreview = mdDiagramPreviewUpload(editor);
  const extensions = mdWhiteboardExtensions(editor);
  return <Suspense>
    {task.kind === "flowchart" && <Flow request={task.request} {...(uploadPreview ? { uploadPreview } : {})} onClose={close} />}
    {task.kind === "mindMap" && <Mind owner={editor} request={task.request} {...(uploadPreview ? { uploadPreview } : {})} onClose={close} />}
    {task.kind === "dataView" && <Table ownerDocument={editor.element.ownerDocument} locale={locale} request={task.request} onClose={close} />}
    {task.kind === "whiteboard" && <Board {...(extensions && { extensions })} owner={editor} request={task.request} {...(uploadPreview ? { uploadPreview } : {})} onClose={close} />}
    {task.kind === "rename" && <Rename request={task.request} locale={locale} onClose={close} />}
  </Suspense>;
}

/** @param props - Source-bound text diagram. @returns Shared visual editor with only installed languages. */
export function TextDiagramTask({ draft, close }: { draft: MdDialogIntent; close: () => void }) {
  const { editor, locale } = useMdControls(), ready = useMenuTaskReady();
  const request = useMemo(() => editor && mdDiagramRequest(editor, draft), [editor, draft]);
  if (!request || !editor || !ready) return null;
  return <Suspense><Diagram ownerDocument={editor.element.ownerDocument} request={request} titleEditable={false} languages={mdDiagramLanguages(editor.state)}
    locale={locale} onClose={close} /></Suspense>;
}
