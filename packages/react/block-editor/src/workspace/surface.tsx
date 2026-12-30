import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { bindBlockNavigation, translateBlockText, blockSearchShortcut, blockStatistics, blockWorkspaceTheme, observeBlockWorkspace, focusBlockEnd } from "@quirekit/block-editor/controls";
import { createQuireKitToaster, QuireButton, QuireIcon, QuireIconButton, QuireLocaleProvider, QuireOverlayProvider, QuireThemeProvider,
  QuireToaster, QuireIconProvider, quireIconRegistry, useQuireKitTheme } from "@quirekit/ui-react";
import { resolveEditorEmbedding, useEditorAssistant } from "@quirekit/editor-ui-react";
import { BlockSearch } from "../toolbar/search";
import { BlockContextTools } from "../toolbar/context";
import { BlockToolbar } from "../toolbar/surface";
import { BlockToolDialogs, useBlockTools } from "../toolbar/tools";
import { BlockContentTasks } from "../content/tasks";
import { BlockDataViews } from "../content/data";
import { BlockEmbeddedHost } from "../embedded/host";
import { BlockObjects, BlockObjectSelection } from "../content/objects";
import { BlockCodeViews } from "../content/code";
import { BlockContainers } from "../containers/host";
import { BlockSelectionToolbar } from "../content/selection";
import { BlockRail } from "./rail";
import { BlockMarquee } from "./marquee";
import { BlockSuggestions } from "./suggestions";
import { BlockOutline } from "./outline";
import { BlockHeader } from "./header";
import { useBlockCopy } from "./copy";
import type { BlockEditorWorkspaceProps } from "./types";

const BlockAssistant = lazy(() => import("./assistant"));

/**
 * @param props - A host-managed, remountable editing session.
 * @returns Native workspace using the current document's interface language.
 */
export function BlockEditorWorkspace(props: BlockEditorWorkspaceProps) {
  const {instance} = props;
  const locale = useSyncExternalStore(instance.onLocaleChange, () => instance.locale, () => instance.locale);
  return <QuireLocaleProvider locale={locale}>
    <QuireIconProvider registry={quireIconRegistry}><BlockSurface {...props}/></QuireIconProvider>
  </QuireLocaleProvider>;
}

/** @param props - The active Block document and optional surrounding tools. @returns Product chrome and retained HTML view. */
function BlockSurface(props: BlockEditorWorkspaceProps) {
  const {instance, onChange} = props;
  const {editor} = instance;
  const embedding = resolveEditorEmbedding(props.embedded);
  const shell = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [workspaceOverlay, setWorkspaceOverlay] = useState<HTMLDivElement | null>(null);
  const revealButton = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState<typeof instance>();
  const sideBySide = useRef(false);
  const [touchToolbar, setTouchToolbar] = useState(false);
  const [compact, setCompact] = useState(false);
  const [outline, setOutline] = useState(false);
  const [focused, setFocused] = useState(false);
  const [wide, setWide] = useState(false);
  const [editable, setEditable] = useState(editor.isEditable);
  const [search, setSearch] = useState<"find" | "replace">();
  const [statistics, setStatistics] = useState("");
  const [title, setTitle] = useState(props.title ?? "");
  const [toaster] = useState(() => createQuireKitToaster({ placement:"bottom-end", duration:4000, max:1 }));
  const [override, setScheme] = useState<"light" | "dark">();
  const inherited = useQuireKitTheme();
  const base = props.theme ?? inherited;
  const scheme = override ?? base?.scheme ?? "light";
  const theme = useMemo(() => blockWorkspaceTheme(base, scheme), [base, scheme]);
  const t = useBlockCopy();
  const live = mounted === instance && !!editor.mountedView;
  const frame = live && host.current && viewport.current && overlay.current
    ? {root:host.current, viewport:viewport.current, documentHost:overlay.current} : null;
  const tools = useBlockTools(editor, editable, frame?.root);

  useLayoutEffect(() => { setTitle(props.title ?? ""); }, [props.title, instance]);
  useLayoutEffect(() => {
    instance.mount(host.current!);
    const releaseLinks = bindBlockNavigation(editor, feedback);
    setMounted(instance);
    const releaseLayout = observeBlockWorkspace(shell.current!, (narrow, touch, isWide) => {
      sideBySide.current = isWide;
      setCompact(narrow);
      setTouchToolbar(touch);
    }, setOutline);
    return () => {
      releaseLinks();
      releaseLayout();
      if (!editor.isDestroyed) instance.unmount();
    };
  }, [instance, editor]);
  useLayoutEffect(() => {
    /** Permissions can also change through the host instance. */
    function sync() { setEditable(editor.isEditable); }
    /** Keep full document counting off the normal text input path. */
    function dirty() { setStatistics(""); onChange?.(editor); }
    sync();
    setStatistics("");
    editor.on("transaction",sync);
    editor.on("update",dirty);
    return () => { editor.off("transaction",sync); editor.off("update",dirty); };
  }, [editor,onChange]);
  /** @param text - Localizable command result. */
  function feedback(text: string) {
    toaster.remove();
    toaster.create({description:translateBlockText(instance.locale, text),type:"info"});
  }
  /** @param next - User title edit or imported backup title. */
  function rename(next: string) { setTitle(next); props.onTitleChange?.(next); }
  /** @param event - A direct press in product-owned whitespace. */
  function blank(event: PointerEvent) {
    if (event.currentTarget === event.target) focusBlockEnd(editor, host.current, event.nativeEvent);
  }
  const options = {readOnly:!editable,...props.toolbarPlugins && {toolbarPlugins:props.toolbarPlugins}};
  const assistant = useEditorAssistant({
    enabled: live && !!props.assistant, hidden: focused, compact, label: t("AI 助手"), className: "qk-block-editor__assistant",
    render: ({close}) => <Suspense fallback={null}>
      <BlockAssistant instance={instance} assistant={props.assistant} close={close}/>
    </Suspense>
  });
  useLayoutEffect(() => { if (assistant.active && !sideBySide.current) setOutline(false); }, [assistant.active]);
  const end = live && !focused && props.renderEnd?.(editor);
  const reveal = !outline && !focused && <div className={compact ? "qk-block-editor__outline-trigger" : "qk-block-editor__outline-reveal"}>
    <QuireIconButton ref={revealButton} variant="ghost" size="sm" label={t("展开目录")} title={t("展开目录")} onMouseDown={event => event.preventDefault()}
      onClick={() => setOutline(true)}><QuireIcon name="documentOutline"/></QuireIconButton>
  </div>;
  return <QuireThemeProvider theme={theme}>
    <QuireOverlayProvider target={workspaceOverlay ?? "body"} strategy="absolute">
    <section ref={shell} lang={instance.locale} data-editable={editable} data-compact={compact || undefined}
      onKeyDown={event => {
        const result = blockSearchShortcut(editor,host.current,event.nativeEvent);
        if (result) setSearch(result);
      }}
      aria-label={t("Block Editor 文档工作区")} style={{height:props.height}}
      className={["qk-block-editor qk-scrollbars qk-type-body",wide && "is-full-width",focused && "is-focus-mode"].filter(Boolean).join(" ")}>
      {embedding.header && <BlockHeader {...{embedding, instance, title, rename, editable, feedback, wide, focused}} dark={scheme === "dark"}
        reveal={compact && reveal} end={<>{compact && end}{assistant.mobileAction}</>} toggleScheme={() => setScheme(scheme === "dark" ? "light" : "dark")}
        toggleEditing={() => { editor.setEditable(!editable); setEditable(editor.isEditable); }}
        changeView={key => { if (key === "width") setWide(!wide); if (key === "focus") setFocused(!focused); }}/>}
      {live && !focused && embedding.header && <div className="qk-block-editor__toolbar">
        <BlockToolbar editor={editor} tools={tools} workspace compact={touchToolbar} feedback={feedback} options={options} onSearch={() => setSearch(search ? undefined : "replace")}/>
      </div>}
      {live && !focused && props.renderActions?.(editor)}
      <div className="qk-block-editor__body" data-qk-chat-resize="">
        <div className={"qk-block-editor__workspace" + (outline && !focused ? " is-outline-open" : "")}>
          {live && viewport.current && outline && !focused && <BlockOutline viewport={viewport.current} editor={editor} editable={editable}
            collapse={() => { setOutline(false); requestAnimationFrame(() => revealButton.current?.focus({preventScroll:true})); }}/>}
          {!compact && reveal}
          <main ref={viewport} className="qk-block-editor__scrollport" onPointerDown={blank}>
            <div className="qk-block-editor__scroll-content" onPointerDown={blank}>
              <article className="qk-block-editor__document" onPointerDown={blank}>
                {!embedding.embedded && <>
                <div className="qk-block-editor__document-label qk-type-helper"><QuireIcon name="fileText" size={16}/> {t("文档")}</div>
                <input className="qk-block-editor__title qk-type-page-title" aria-label={t("文档标题")} value={title}
                  placeholder={t("未命名文档")} readOnly={!editable} onChange={event => rename(event.target.value)}/>
                <div className="qk-block-editor__subtitle qk-type-helper">
                  {t(editable ? "让想法自然展开。输入 / 插入内容块。" : "阅读模式 · 内容已锁定")}
                </div>
                </>}
                <div ref={host} className="qk-block-editor__content qk-prose qk-prose--compact" onPointerDown={blank}/>
              </article>
              <div ref={overlay} data-block-document-overlays="" className="qk-block-editor__document-overlays"/>
            </div>
            {frame && editable && <BlockRail editor={editor} viewport={frame.viewport} documentHost={frame.documentHost} feedback={feedback}/>}
            {frame && typeof editor.commands.insertBlockAt === "function" && <BlockMarquee editor={editor} frame={frame}/>}
            {frame && editable && <BlockSuggestions editor={editor} root={frame.root} portalTarget={frame.documentHost} feedback={feedback}/>}
          </main>
        </div>
        {!compact && end}
        {assistant.end}
      </div>
      {live && search && viewport.current && shell.current && <BlockSearch editor={editor} frame={{root:shell.current,viewport:viewport.current}}
        replace={search === "replace"} close={() => { setSearch(undefined); editor.commands.focus(); }}/>}
      {frame && !search && editable && <BlockContextTools {...{editor, frame, tools, compact, feedback, options}}/>}
      {frame && <BlockToolDialogs {...{editor, tools, frame}}/>}
      {live && <BlockObjectSelection editor={editor}/>}
      <QuireOverlayProvider target={overlay.current ?? "body"} strategy="absolute">
        <BlockDataViews editor={editor}/>
        <BlockCodeViews editor={editor} compact={compact}/>
        <BlockContainers editor={editor} frame={frame} compact={compact}/>
      </QuireOverlayProvider>
      <BlockEmbeddedHost editor={editor}/>
      {frame && <BlockSelectionToolbar editor={editor} frame={frame} compact={compact}/>}
      <BlockObjects editor={editor} openLink={tools.openLink} editable={editable} frame={frame} covered={!!tools.task}/>
      {frame && editable && <BlockContentTasks instance={instance} renderMath={props.renderMath} frame={frame}/>}
      {live && props.children}
      <div ref={setWorkspaceOverlay} className="qk-block-editor__workspace-overlays" data-block-workspace-overlays="">
        <QuireToaster toaster={toaster}/>
      </div>
      <footer className="qk-block-editor__footer">
        <span>{t(editable ? "选中文字，开始排版" : "只读")}</span>
        <QuireButton size="xs" variant="ghost" onClick={() => setStatistics(blockStatistics(editor))}>{statistics || t("字数统计")}</QuireButton>
      </footer>
    </section>
    </QuireOverlayProvider>
  </QuireThemeProvider>;
}
