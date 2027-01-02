import { forwardRef, useLayoutEffect, useMemo, useState, type ForwardedRef } from "react";
import { createPortal } from "react-dom";
import { useClassicPlugins } from "./plugins";
import { FontContext, useClassicFonts } from "./text/host";
import { OperationFeedback } from "./feedback";
import { WorkspaceWidgets } from "./widgets";
import { createClassicSessionExtensions, openClassicSessionDocument, classicCanvasView, classicMobileWidth, handleClassicEditorPageKey, classicSvgView, releaseClassicInitialRender } from "@quirekit/classic-editor/shared";
import { DocumentEditor, type Editor } from "@quirekit/core-react";
import { resolveBuiltinClassicEditorMessage, ClassicEditorTaskFeedbackRuntime } from "@quirekit/classic-editor/shared";
import { resolveEditorEmbedding } from "@quirekit/editor-ui-react";
import { useAppearance } from "./ribbon/switches";
import { QuireButton, useQuireNarrowLayout, defaultTheme, useQuireKitLocale, useQuireKitTheme } from "@quirekit/ui-react";
import { resolveClassicEditorMediaServices } from "@quirekit/classic-editor/media";
import { createPagination, createPages, PageStatus } from "./pages";
import { OutlinePane } from "./outline";
import { classicFileTarget, saveFile } from "./ribbon/persistence";
import { ClassicRibbon } from "./ribbon/header";
import type { ClassicEditorProps } from "./types";

export { classicTextExtensions } from "@quirekit/classic-editor/shared";

/**
 * @param options - Per-document host policy.
 * @param ref - Core commands shared across renderer switches.
 * @param workspace - Include the document file controls.
 * @returns Native product chrome and one persistent editing session.
 */
function useClassicSurface(options: ClassicEditorProps, ref: ForwardedRef<Editor>, workspace: boolean) {
  const fonts = useClassicFonts(options);
  const inherited = useQuireKitTheme();
  const locale = useQuireKitLocale();
  const [language, setLanguage] = useState<string>();
  const activeLanguage = language ?? options.locale ?? locale;
  const en = activeLanguage.startsWith("en");
  const [initialLanguage] = useState(en ? "en" as const : "zh-CN" as const);
  const parent = options.theme ?? inherited ?? defaultTheme;
  const {theme, ...appearance} = useAppearance(parent);
  const [sidebarHost, setSidebarHost] = useState<HTMLElement | null>(null);
  const [statusHost, setStatusHost] = useState<HTMLSpanElement | null>(null);
  const [rulerHost, setRulerHost] = useState<HTMLDivElement | null>(null);
  const [outline, setOutline] = useState(true);
  const toggleOutline = () => setOutline(value => !value);
  const header = options.header !== false && (!workspace || resolveEditorEmbedding(options.embedded).header);
  const chrome = workspace && header;
  const [shell, setShell] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => { if (shell) shell.lang = activeLanguage; }, [shell, activeLanguage]);
  const [editHost, setEditHost] = useState<HTMLDivElement | null>(null);
  const [mobileActions, setActions] = useState<HTMLDivElement | null>(null);
  const compact = useQuireNarrowLayout(chrome ? shell : null, shell ? classicMobileWidth(shell.ownerDocument.defaultView!) : 0);
  const [view, setView] = useState<"canvas" | "svg">("canvas");
  const [name,setFilename] = useState<string>();
  const filename = name ?? options.title ?? (en ? "Untitled document" : "未命名文档");
  const [media] = useState(() => resolveClassicEditorMediaServices(options.media));
  const [tasks] = useState(() => new ClassicEditorTaskFeedbackRuntime());
  const [pagination] = useState(createPagination);
  const [hints] = useState(() => ({ invisible:false, hidden:false }));
  const backend = options.backend ?? view;
  const switchView = options.backend === undefined ? setView : options.onBackendChange;
  const kit = options.starterKit !== false;
  const preset = options.preset;
  /** @param mount - Renderer-owned element. @returns Identical page ownership for both backends. */
  const runtime = (mount: HTMLElement) => ({
    ...createPages(mount, theme, hints, en, media, pagination, preset?.documentPages),
    // Only the live session owns a font preload and releases the deferred view on mount.
    deferInitialRender: mount.ownerDocument.fonts !== undefined
  });
  const content = useMemo(() => options.content ?? preset?.document(initialLanguage), [options.content, preset, initialLanguage]);
  const plugins = useClassicPlugins(options, content, en ? "en" : "zh-CN", backend);
  const extensions = useMemo(() => createClassicSessionExtensions(
    preset?.extensions ?? (kit ? undefined : []), options.extensions, plugins.extensions,
  ), [kit, preset, options.extensions, plugins.extensions]);
  // Plugins prepare the opened document before the editor holds it, so the change is not an edit.
  const opened = useMemo(() => openClassicSessionDocument(content, plugins.plugins,
    { now: options.now, editable: !options.readOnly, extensions }), [content, plugins.plugins]);
  return <FontContext.Provider value={fonts.host}><DocumentEditor {...options} header={header} contentClassName="qk-classic-editor__document-scroll-content" theme={theme} locale={activeLanguage} {...opened !== undefined && {content: opened}} starterKit={false} ref={ref} mode={backend} extensions={extensions}
    onChange={editor => {
      fonts.update(editor);
      options.onChange?.(editor);
    }}
    onReady={editor => {
      fonts.mount(editor);
      // A mode switch replaces the view without replacing the document or the font set.
      const prepare = () => {
        const view = editor.view;
        if (view.initialRenderPending) releaseClassicInitialRender(editor, view.dom.ownerDocument.fonts,
          () => !editor.isDestroyed && editor.mountedView === view);
      };
      editor.on("mount", prepare);
      editor.on("destroy", () => editor.off("mount", prepare));
      prepare();
      const root = editor.view.dom.closest<HTMLElement>(".qk-editor-workspace");
      root?.classList.add("qk-classic-editor");
      // The workspace survives renderer replacement. Resolve its current scroll owner only for paging.
      const page = (event: KeyboardEvent) => {
        if (event.defaultPrevented || root?.hasAttribute("data-qk-document-preview")
          || (event.key !== "PageDown" && event.key !== "PageUp")) return;
        const viewport = editor.mountedView?.dom.closest<HTMLElement>(".qk-classic-editor__workspace-viewport");
        if (!handleClassicEditorPageKey(event, editor, viewport ?? undefined)) return;
        event.preventDefault();
        event.stopPropagation();
      };
      root?.addEventListener("keydown", page, true);
      editor.on("destroy", () => root?.removeEventListener("keydown", page, true));
      setShell(root);
      preset?.prepare?.(editor, en ? "en" : "zh-CN");
      plugins.mount(editor, root, media);
      options.onReady?.(editor);
      options.onDocumentReady?.(classicFileTarget(editor, media, pagination));
    }}
    renderEnd={editor => {
      const contributions = options.renderEnd?.(editor);
      const extra = preset || options.renderDocumentPanel ? <>
        <aside className="qk-classic-editor__sidebar qk-classic-editor__sidebar--right" data-qk-classic-sidebar="right" ref={setSidebarHost}/>
        {contributions}
      </> : contributions;
      if (!options.renderDocumentPanel && !preset?.documentSurfaces?.length) return extra;
      const context = {...classicFileTarget(editor, media, pagination), name:filename,
        locale:en ? "en" : "zh-CN", ownerDocument:editor.view.dom.ownerDocument} as const;
      return <>{extra}
        {preset?.documentSurfaces?.map(({ id, Surface }) => <Surface key={id} {...context} tasks={tasks}/>)}
        {options.renderDocumentPanel?.({
          ...context, mobileActions, download:() => saveFile(context,options,"docx"),
          renderSidebar: (content, close) => sidebarHost && <>
            {compact && <QuireButton variant="text" className="qk-classic-editor__mobile-panel-dismiss"
              aria-label={resolveBuiltinClassicEditorMessage(context.locale, "close")} onClick={close}/>}
            {createPortal(content, sidebarHost)}
          </>
        })}
      </>;
    }}
    renderStart={editor => options.renderStart ? options.renderStart(editor) : chrome && !compact && <OutlinePane editor={editor} en={en} open={outline} toggle={toggleOutline}/>}
    renderViewportHeader={() => <div className="qk-classic-editor__workspace-header qk-layout-fixed" ref={setRulerHost}/>}
    {...(kit || preset) && {renderHeader:(editor: Editor) => <ClassicRibbon options={plugins.toolbarPlugins ? {...options, toolbarPlugins: plugins.toolbarPlugins} : options}
      {...appearance} filename={filename} setFilename={setFilename} selectLocale={setLanguage} {...{editor,tasks,en,workspace,compact,editHost,setActions,backend,switchView,hints,media,pagination,rulerHost,statusHost,sidebarHost,outline,toggleOutline}}/>}}
    renderFooter={editor => {
      const mount = editor.mountedView?.elements.root.parentElement;
      return mount && <>
        {preset?.workspaceWidgets && <WorkspaceWidgets widgets={preset.workspaceWidgets} locale={en ? "en" : "zh-CN"}/>}
        {shell && <OperationFeedback root={shell} en={en} tasks={tasks} host={statusHost}/>}
        <PageStatus {...{editor,mount,en,compact,pagination}} readOnly={!!options.readOnly} show={chrome && !compact} setStatusHost={setStatusHost}/>
        {compact && <div className="qk-classic-editor__mobile-edit-bar" ref={setEditHost}/>}
      </>;
    }}
    views={[
      mount => classicCanvasView(theme, mount.parentElement!.parentElement!, runtime(mount)),
      mount => classicSvgView(theme, runtime(mount))
    ]}/></FontContext.Provider>;
}

/** @param props - Document and rendering policy. @param ref - Core editor. @returns Embeddable editor with its native ribbon. */
export const ClassicEditor = forwardRef<Editor, ClassicEditorProps>(function ClassicEditor(props, ref) {
  return useClassicSurface(props, ref, false);
});

/** @param props - Document, file services and rendering policy. @param ref - Core editor. @returns Standalone editing workspace. */
export const ClassicEditorWorkspace = forwardRef<Editor, ClassicEditorProps>(function ClassicEditorWorkspace(props, ref) {
  return useClassicSurface(props, ref, true);
});
