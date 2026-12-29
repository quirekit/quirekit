import { ObjectSurface } from "./workspace/objects";
import { useMdEditorHandle } from "./workspace/handle";
import { mdCommentExtensions, mdCommentsMessages } from "@quirekit/md-editor-comments/controls";
import { Comments } from "./comments/workspace";
import { useGraphics } from "./workspace/graphics";
import { useFiles } from "./files/workspace";
import { usePanels } from "./workspace/panels";
import { Properties, Reader, useDocumentSession } from "./workspace/session";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useMsfeEditor, ReactComponentViewRenderer, ReactNodeViewHost } from "@quirekit/msfe-react";
import { DocumentProperties, type PreviewEditRequest } from "@quirekit/msfe-markdown-extras";
import { QuireAlert, QuireProseSource, QuireLocaleProvider, QuireThemeProvider, useQuireKitLocale, useQuireKitTheme, createUiThemeOverrideStyle } from "@quirekit/ui-react";
import { setMdView } from "@quirekit/md-editor";
import { dismissMobileSelection, createMdWorkspaceOptions, createDialogIntent, bindMdRetainedSelection, bindMdDialogTheme, openMdGraphic, createPreviewIntent, dispatchMdIntent, documentViewport,
  mdDocumentTheme, mdEditorMessages, nextMdView, prepareMdDocument,
  setMdDocumentTitle, setMdHostInsertions, setMdImageStorage } from "@quirekit/md-editor/controls";
import type { MsfeTarget } from "@quirekit/msfe-core";
import { DocumentContext } from "./controls/context";
import { reactControls } from "./controls/renderers";
import { SearchPanel } from "./controls/search";
import { EditorTask } from "./toolbar/tasks";
import { getComments } from "@quirekit/msfe-comments";
import { FloatingSelection } from "./selection/floating";
import { MobileSelection } from "./selection/mobile";
import { Toolbar } from "./toolbar/toolbar";
import { useMdLookup } from "./workspace/blocks/lookup";
import { useMdSlash } from "./workspace/blocks/slash";
import { createRail } from "./workspace/blocks/rail";
import { BlockInsertion } from "./workspace/blocks/insertion";
import type { MdBlockInsertionRequest } from "@quirekit/md-editor/controls";
import { useMdLayout } from "./workspace/layout";
import { Modes, WorkspaceHost } from "./workspace/modes";
import { Outline } from "./workspace/outline";
import type { MdCommentsHandle, MdEditorProps, MdEditorView, MdTask } from "./types";

/** @param props - Initial document and active view. @returns One editor per document id. */
export function MdEditor(props: MdEditorProps) {
  return <QuireThemeProvider><Session key={props.documentId} {...props} /></QuireThemeProvider>;
}

/** @param props - Current host preferences. @returns MSFE with portal support and source-preserving mode changes. */
function Session(props: MdEditorProps) {
  const root = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), dock = useRef<HTMLDivElement>(null);
  const parent = useRef<HTMLDivElement>(null), reader = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState<MdEditorView>("document"), [localLock, setLocalLock] = useState(false);
  const [task, setTask] = useState<MdTask>(), [failed, setFailed] = useState(false);
  const view = props.view ?? local, reading = view === "reading", locked = props.readOnly ?? localLock;
  const inherited = useQuireKitLocale(), locale = (props.locale ?? inherited).startsWith("en") ? "en" : "zh-CN";
  const text = mdEditorMessages[locale], theme = useQuireKitTheme(), scheme = theme?.scheme ?? "light";
  const documentStyle = useMemo(() => props.layout === "embedded" ? undefined : createUiThemeOverrideStyle(mdDocumentTheme, theme) as CSSProperties, [theme, props.layout]);
  const fixed = props.layout !== "embedded", showToolbar = !reading && props.toolbar !== false;
  const comments = useRef<MdCommentsHandle>(null), mobileTask = useRef<HTMLElement>(null), overlay = useRef<HTMLDivElement>(null);
  const [dockActive, setDockActive] = useState(false);
  const [side, reserve] = useState(false);
  const layout = useMdLayout(root, bar, dock, !!props.outline, fixed, showToolbar, props.blockControls !== false, side, props.outlinePosition);
  const [rail] = useState(createRail);
  const [insertion,insert] = useState<MdBlockInsertionRequest>();
  const graphics = useGraphics(), files = useFiles(props, locale);
  const busy = !!(reading || locked || task || insertion || files.busy || graphics.busy);
  const lookup = useMdLookup(props,busy);
  const slash = useMdSlash(() => props.slashMenu !== false && !layout.mobile && !busy && !lookup.session && !rail.busy());
  const latest = useRef({ props, execute, preview });
  useLayoutEffect(() => { latest.current = { props, execute, preview }; });
  const session = useMsfeEditor(parent, () => ({
    ...createMdWorkspaceOptions({ ...props, view, readOnly: locked }, {
      locale, controls: reactControls, graphics: graphics.host,
      viewport: documentViewport(() => bar.current, () => dock.current, () => mobileTask.current),
      shortcut: value => latest.current.execute(value), slash: slash.extension, edit: request => latest.current.preview(request),
      blocks: () => rail.extension, pickers: lookup.triggers,
      ...(props.properties && { properties: DocumentProperties.configure({ enabled: false, defaultCollapsed: true, locale, render: ReactComponentViewRenderer(Properties) }) }),
      comments: props.comments ? mdCommentExtensions(props.comments, mdCommentsMessages[locale].comments, () => !!comments.current?.comment()) : [],
    }),
    ...(props.documentId !== undefined && { documentId: props.documentId }),
    ...(props.icons && { icons: props.icons }), theme: scheme,
    searchPanel: props.searchPanel ?? ReactComponentViewRenderer(SearchPanel),
    onChange: event => latest.current.props.onChange?.(event),
    onError: cause => { setFailed(true); latest.current.props.onError?.(cause); },
  }), owner => {
    prepareMdDocument(owner);
    setMdHostInsertions(owner, props.insertions ?? []);
    props.onReady?.(owner);
  });
  const editor = session?.editor;
  const generation = useDocumentSession(editor, view, reader, () => {
    panels.reset(); files.reset();
    lookup.close();
    setTask(undefined);
    insert(undefined);
    setFailed(false);
  });
  const panels = usePanels(props.panels, editor, locale, generation);
  useMdEditorHandle(props.ref, editor, comments, (mode, id) => {
    if (editor && !task && !insertion && !files.busy && !graphics.busy && !lookup.session) files.file(editor, mode, id);
  });
  useLayoutEffect(() => editor && bindMdRetainedSelection(editor), [editor]);
  useLayoutEffect(() => { if (editor) bindMdDialogTheme(editor.element, () => theme); }, [editor, theme]);
  useEffect(() => { if (editor) setMdImageStorage(editor, props.images); }, [editor, props.images]);
  useEffect(() => { if (editor) setMdDocumentTitle(editor, props.label); }, [editor, props.label]);
  useEffect(() => { editor?.setTheme(scheme); }, [editor, scheme]);
  useEffect(() => {
    if (!editor) return;
    if (view === "reading") editor.setReadOnly(locked); else setMdView(editor, view, locked);
  }, [editor, view, locked]);
  useEffect(() => () => {
    if (task?.kind === "edit") task.draft.anchor.release();
  }, [task]);
  /** @param request - Preview source. @returns Whether the parameters opened. */
  function preview(request: PreviewEditRequest): boolean {
    if (task || insertion || files.busy || graphics.busy || reading) return false;
    const draft = createPreviewIntent(request);
    if (draft) setTask({ kind: "edit", draft });
    return !!draft;
  }
  /** @param value - Command identifier. @param target - Optional captured range.
   * @param feedback - Local toolbar notice for a rejected action. @returns Whether the workspace accepted this request. */
  function execute(value: string, target?: MsfeTarget, feedback?: (message: string) => void): boolean {
    if (!editor || task || insertion || files.busy || graphics.busy || reading) return false;
    if (editor.state.readOnly && !value.startsWith("export") && !["shortcuts", "wordExport", "comments-panel", "comment-previous", "comment-next", "comment", "comment-document"].includes(value)) return false;
    dispatchMdIntent(editor, value, locale, target ?? editor.captureTarget(), {
      ...(feedback && { feedback }), shortcuts: () => setTask({ kind: "shortcuts" }),
      edit: (kind, range, body) => {
        const draft = createDialogIntent(editor, kind, range, body);
        if (draft) setTask({ kind: "edit", draft });
      },
      comment: () => comments.current?.comment(), comments: () => comments.current?.comments(),
      documentComment: () => comments.current?.documentComment(), commentStep: direction => comments.current?.commentStep(direction),
      file: (mode, id) => files.file(editor, mode, id),
      ...(files.template ? { template: files.template } : {}),
    }, () => openMdGraphic(editor, value, target, graphics.host));
    return true;
  }
  /** @param value - Requested projection, controlled by the host when supplied. */
  function select(value: MdEditorView): void { setLocal(value); props.onViewChange?.(value); }
  /** @param value - Host permission request or local review preference. */
  function setLocked(value: boolean): void { setLocalLock(value); props.onReadOnlyChange?.(value); }
  const compact = layout.mobile || (layout.width > 0 && layout.width < 768);
  const modes = props.viewControls !== false && <Modes compact={compact} toolbar={layout.mobile} view={view} select={select} locked={locked}
    setLocked={props.readOnly !== undefined && !props.onReadOnlyChange ? undefined : setLocked} properties={!!props.properties} settings={props.settings} />;
  const controls = {insert, mentions:lookup.contacts, plugins:props.toolbarPlugins, execute, docx:!!props.docx, exporters:props.exporters, templateName:files.name};
  const toolbar = editor && showToolbar && (layout.mobile || props.toolbar !== "floating") && <Toolbar onPanel={setDockActive} editor={editor} {...controls}/>;
  const sticky = fixed && !layout.mobile && toolbar ? bar : null;
  const canComment = !!(props.comments && editor && getComments(editor)?.writable());
  return <QuireLocaleProvider locale={locale}><DocumentContext.Provider value={{ editor, locale, overlay, root, mobileTask, fixed, mobile: layout.mobile, images: props.images, documents: props.documentLinks?.search }}>
    <WorkspaceHost modes={modes} label={props.label ?? text.editor}>
      <div ref={root} className="md-editor qk-scrollbars min-w-0 bg-qk-surface-page" lang={locale} data-layout={props.layout ?? "document"} data-block-controls={props.blockControls !== false}
        onKeyDownCapture={event => {
          const next = nextMdView(event.nativeEvent, view, event.currentTarget);
          if (next) select(next);
        }}
        data-comments={side ? "side" : undefined} data-panel-open={panels.active} data-panel-layout={panels.layout} data-qk-chat-resize={fixed ? "viewport" : "parent"}
        data-outline={layout.presentation.mode === "none" ? undefined : layout.presentation.mode} data-outline-position={layout.presentation.mode === "none" ? undefined : layout.presentation.position}
        data-rails={layout.rails ? "" : undefined} style={layout.rails as CSSProperties}>
        <div ref={bar} className="md-editor__toolbar" onClickCapture={() => { if (layout.mobile && editor) dismissMobileSelection(editor); }} hidden={(!toolbar || layout.mobile) && !panels.toggles && !(layout.mobile && modes)}
          data-tools-only={layout.mobile || !toolbar || undefined}>{layout.mobile ? modes : toolbar}{panels.toggles}</div>
        {failed && <div className="md-editor__document md-editor__error grid min-w-0 gap-qk-group p-qk-group">
          <QuireAlert color="danger" role="alert" title={editor ? text.editorError : text.editorStartError}
            description={editor ? text.editorErrorHint : text.editorStartErrorHint} closable={!!editor}
            onClose={() => { setFailed(false); editor?.focus(); }} />
          {!editor && <QuireProseSource code={props.markdown ?? ""} language="markdown" filename="document.md" />}
        </div>}
        {props.header && <div className="md-editor__document md-editor__header">{props.header}</div>}
        <div ref={parent} className="md-editor__document" style={documentStyle} hidden={reading}
          data-has-header={!!props.header || undefined} data-has-footer={!!props.footer || undefined} />
        {reading && editor && <div className="md-editor__document md-editor__reading outline-none" data-md-reading tabIndex={-1} ref={reader} style={documentStyle}>
          <Reader key={generation} editor={editor} />
        </div>}
        {props.footer && <div className="md-editor__document md-editor__footer">{props.footer}</div>}
        {editor && layout.presentation.mode !== "none" && <Outline root={root} toolbar={bar} presentation={layout.presentation} collapse={layout.collapse} />}
        {panels.surface}
        {layout.mobile && toolbar && <div className="md-mobile-dock" data-fixed={fixed} style={layout.dockStyle}
          ref={dock} data-md-mobile-dock data-qk-not-prose="">{toolbar}</div>}
        {editor && props.comments && <Comments editor={editor} root={root} ref={comments} options={props.comments} width={layout.width}
          fixed={fixed} reserve={reserve} mentions={lookup.comments} reading={reading} />}
        {insertion && <BlockInsertion request={insertion} host={graphics.host} mentions={lookup.contacts} close={() => insert(undefined)}/>}
        {editor && !reading && !task && !insertion && !files.busy && !graphics.busy &&
          <ObjectSurface portal={overlay} editor={editor} host={graphics.host} locale={locale} locked={locked} toolbar={sticky}
            renderSelection={(portal, layer) => !rail.busy() && (layout.mobile ? !dockActive &&
              <MobileSelection editor={editor} root={root} fixed={fixed} panel={mobileTask} portal={portal} actions={props.selectionActions}
                comment={canComment ? () => comments.current?.comment() : undefined}/>
              : showToolbar && (props.toolbar === "floating" || props.selectionToolbar !== false) && !slash.read() &&
                <FloatingSelection editor={editor} layer={layer} fixed={sticky} commentable={canComment || !!props.selectionActions?.length}
                  selectionActions={props.selectionActions} {...controls}/>)}
            rail={props.blockControls === false ? undefined : rail} slash={slash} insert={insert} lookup={lookup}
            editLink={target => execute("link",target)} previewLink={props.documentLinks?.preview}
            imageEdit={props.imageEdit} openImage={target => execute("image", target)} editPreview={preview} />}
        {files.surface}{graphics.surface}
        {session && <ReactNodeViewHost host={session.host} />}
        {task && <EditorTask task={task} comments={!!props.comments} blockMenu={props.blockControls !== false}
          close={() => { setTask(undefined); editor?.focus(); }} />}
      </div>
    </WorkspaceHost>
  </DocumentContext.Provider></QuireLocaleProvider>;
}
