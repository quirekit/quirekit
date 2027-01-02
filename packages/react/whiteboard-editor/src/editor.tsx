import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookShelf } from "./books";
import { bookMessages } from "@quirekit/whiteboard-editor/controls";
import { QuireIconButton, QuireAlert, QuireIconProvider, quireIconRegistry, QuireButton, QuireIcon, QuireLocaleProvider, QuireMenu, QuireThemeProvider, QuireToolbar, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent, useQuireKitLocale, useQuireKitTheme } from "@quirekit/ui-react";
import { WhiteboardError } from "@quirekit/whiteboard";
import { Assistant, prepareAssistant } from "./assistant";
import { BoardToolbar } from "./toolbar";
import { BoardControls } from "./controls";
import { PageActions } from "./page-actions";
import { BoardMenu } from "./navigation";
import { whiteboardHeader, observeWhiteboardHeader, createWhiteboardWorkspace, type WhiteboardEditor as Runtime, type WhiteboardControl, type WhiteboardContextMenu, type WhiteboardPageTask, bindWhiteboardControls, createWhiteboardRecovery, whiteboardDraftMessage, type WhiteboardRecoveryState, exportWhiteboardFile, insertWhiteboardTopics, whiteboardAccept, readWhiteboardFile, guardWhiteboardLeave, whiteboardControls, whiteboardMessages, whiteboardErrorMessage } from "@quirekit/whiteboard-editor/controls";
import { useEditorTask, useEditorSurface } from "@quirekit/editor-ui-react";
import type { WhiteboardEditorHandle, WhiteboardEditorProps } from "./types";

/** @param props - Board and permissions. @param ref - Scene and snapshot API. @returns Interactive whiteboard. */
export const WhiteboardEditor = forwardRef<WhiteboardEditorHandle, WhiteboardEditorProps>(function WhiteboardEditor(props, ref) {
  const language = useQuireKitLocale(), inherited = useQuireKitTheme();
  const locale = props.locale ?? language, scheme = (props.theme ?? inherited)?.scheme ?? "light";
  const shell = useRef<HTMLElement>(null);
  const [filesOpen,setFilesOpen] = useState(false);
  useLayoutEffect(()=>{setFilesOpen(false);},[props.document,props.library?.namespace,props.library?.access,props.readOnly]);
  /** Return keyboard focus to the file command after restoring the board. */
  function dismissFiles():void{
    setFilesOpen(false);
    requestAnimationFrame(()=>shell.current?.querySelector<HTMLElement>("[data-book-launch]")?.focus());
  }
  const [compact, setCompact] = useState(false);
  const [reload, reopen] = useState(0);
  useLayoutEffect(() => observeWhiteboardHeader(shell.current!, setCompact), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const [showTitle, setShowTitle] = useState(false);
  const [context, setContext] = useState<WhiteboardContextMenu>();
  const [outlets, setOutlets] = useState<Record<string, WhiteboardControl[]>>({});
  const [pageTask, setPageTask] = useState<WhiteboardPageTask>();
  const [assistant,setAssistant]=useState(false), [started,setStarted]=useState(false);
  const [attempt,retry]=useState(0);
  const [pdf,setPdf]=useState(false);
  const [book,setBook]=useState(false);
  const [regions,setRegions]=useState(0);
  const [dirty, mark] = useState(false);
  const text = whiteboardMessages(locale);
  const input = useRef<HTMLInputElement>(null);
  const version = useRef(0);
  const [pending, setPending] = useState<File>();
  const owner = useRef<ReturnType<typeof createWhiteboardRecovery> | null>(null);
  const [recovery,show] = useState<WhiteboardRecoveryState>();
  const drafts = props.drafts;
  // A changed storage identity is a new session. Equivalent options passed inline preserve the live board.
  const source = useMemo(() => ({ ...props.document }),[props.document,drafts?.documentId,drafts?.namespace,drafts?.insertion,drafts?.store,reload]);
  const blocked = !!recovery?.blocked;
  const readOnly = !!props.readOnly || blocked;
  const layout = whiteboardHeader(outlets, compact, props.header !== false, readOnly, !!recovery?.state?.candidate);
  const status = whiteboardDraftMessage(recovery?.state,locale);
  const { host, engine, error, run } = useEditorSurface({...props,document:source}, ref, async ({ container, signal, current }) => {
    let runtime:Runtime | undefined;
    const lifetime = new AbortController();
    /** A restore invalidates the host preview but never publishes to the host. */
    function changed() {
      if (!signal.aborted) { version.current++; mark(true); current().onChange?.(); }
    }
    const draft = createWhiteboardRecovery({
      runtime:() => runtime, changed, readOnly:() => signal.aborted || !!current().readOnly,
      notify:state => { if (!signal.aborted) show(state); }
    });
    owner.current = draft;
    // Capture last stable input before unmount.
    setOutlets({});
    signal.addEventListener("abort", () => {
      draft.stop();
      if (owner.current === draft) owner.current = null;
      queueMicrotask(() => lifetime.abort());
    }, { once:true });
    await draft.start(source,drafts,container.ownerDocument);
    signal.throwIfAborted();
    const initial = draft.opening(source, !current().embedded && !current().transport);
    runtime = await createWhiteboardWorkspace({ container, signal:lifetime.signal, document:initial, locale,
      bookPage:current().bookPage, extensions:current().extensions, embedOrigins: current().embedOrigins, transport:current().transport, fileSource: current().fileSource, theme:scheme, readOnly:!!current().readOnly || draft.snapshot().blocked,
      onContextMenu: menu => { if (!signal.aborted) setContext(menu); },
      onControls:(group, controls) => {
        if (!signal.aborted) setOutlets(previous => {
          const next = {...previous};
          if (controls.length) next[group] = controls;
          else delete next[group];
          return next;
        });
      },
      onPageTask: task => { if (!signal.aborted) setPageTask(task); },
      onFileModeChange:(value,count,paper)=>{if(!signal.aborted){setPdf(paper);setBook(value);setRegions(count);}},
      onChange:() => { if (!signal.aborted && !draft.snapshot().blocked) { draft.change(); changed(); } }
    });
    draft.restoreView();
    const live = runtime;
    /** @param scope - Requested source and preview scope. @returns A matched pair after recovery is resolved. */
    async function capture(scope: "snapshot" | "snapshotPage" | "snapshotSelection") {
      if (draft.snapshot().blocked) throw new WhiteboardError("recoveryRequired",text.recoveryRequired);
      return live[scope]();
    }
    return {
      ...live,
      snapshot: () => capture("snapshot"),
      snapshotPage: () => capture("snapshotPage"),
      snapshotSelection: () => capture("snapshotSelection"),
      /** @param accepted - Continuing host baseline. @returns Cleanup outcome for the inspected token. */
      async clearDraft(accepted) {
        const ok = await draft.clear(accepted);
        if (ok && !signal.aborted) mark(false);
        return ok;
      }
    };
  });
  useEffect(() => { props.onDraftPending?.(blocked); },[blocked,props.onDraftPending]);
  useLayoutEffect(() => { run(instance => instance.setFileSource(props.fileSource)); }, [engine,props.fileSource]);
  useLayoutEffect(() => { run(instance => instance.setFileRelations?.(props.fileRelations)); }, [engine,props.fileRelations]);
  useLayoutEffect(() => { run(instance => instance.setReadOnly(readOnly)); }, [engine,readOnly]);
  useEffect(() => { run(instance => instance.setLocale(locale)); }, [engine, locale]);
  useEffect(() => { run(instance => instance.setEmbedOrigins?.(props.embedOrigins)); }, [engine, props.embedOrigins]);
  useEffect(() => { run(instance => instance.setTheme(scheme)); }, [engine, scheme]);
  /** @param open - The phone overlay restores this same canvas when it releases the background. */
  function toggleAssistant(open: boolean): void {
    engine?.focus();
    if (open) setStarted(true);
    setAssistant(open);
  }
  const task = useEditorTask(engine);
  useEffect(()=>{setAssistant(false);setStarted(false);},[engine,readOnly,props.ai]);
  useEffect(() => { setContext(undefined); setPageTask(undefined); setPending(undefined); mark(false); version.current = 0; }, [engine]);
  useEffect(() => { if (readOnly) setPending(undefined); }, [readOnly]);
  const unavailable = !engine ? text.notReady : task.busy ? text.processing : undefined;
  useEffect(() => {
    const owner = host.current?.ownerDocument.defaultView;
    if (dirty && owner && !props.bookPage) return guardWhiteboardLeave(owner);
  }, [dirty, host]);
  const controls = whiteboardControls(text, unavailable, blocked ? text.recoveryRequired : props.readOnly ? text.boardReadonly : undefined, book, regions, engine?.fixedViewport,pdf);
  const toolbar = bindWhiteboardControls(controls,props.toolbarPlugins,!engine || readOnly || task.busy);

  /** @param file - Board selected by the user, confirmed again if it changed during the read. */
  function replace(file: File) {
    if (!engine || readOnly || task.busy) return;
    const revision = version.current;
    setPending(undefined);
    void task.run(async signal => {
      try {
        const source = await readWhiteboardFile(file);
        if (signal.aborted || input.current?.disabled !== false) return;
        if (version.current !== revision) { setPending(file); return; }
        await engine.importScene(source);
        if (!signal.aborted) mark(true);
      } catch (cause) { throw new Error(whiteboardErrorMessage(cause, locale), { cause }); }
    });
  }

  /** @param key - Selected toolbar operation. */
  function execute(key: string) {
    if (unavailable) return;
    const command = layout.actions.get(key);
    if (command) { command(); return; }
    run(instance => toolbar.execute(instance, key, value => {
      if (value === "fit") return instance.fit();
      if (value === "import" && !readOnly) input.current?.click();
      if (value === "source" || value === "png" || value === "pdf") {
        const owner = host.current!.ownerDocument;
        return task.run(signal => exportWhiteboardFile(owner, instance, props.document.title, value, signal));
      }
    }));
  }

  const draft = recovery?.state?.candidate;
  const menu = {
    snapshot: recovery, locale, utilities: layout.entries,
    disabled: !!props.readOnly || !!recovery?.working || !engine, select: execute,
    restore: () => void owner.current?.restore(), download: () => owner.current?.download(locale),
    discard: () => void owner.current?.discard().then(reset => { if (reset) reopen(n => n + 1); })
  };
  return <QuireLocaleProvider locale={locale}><QuireThemeProvider theme={props.theme}><QuireIconProvider registry={quireIconRegistry}>
    <section ref={shell} inert={filesOpen} aria-hidden={filesOpen || undefined} data-compact={compact || undefined} className="qk-whiteboard-editor qk-scrollbars" data-embedded={props.embedded || undefined} lang={locale}
      style={{ height: props.height }} aria-label={text.workspace} aria-busy={(!engine && !error) || task.busy}>
      {props.header !== false && <header className="qk-whiteboard-editor__header">
        <BoardMenu key={draft?.token ?? "files"} {...menu} files={compact ? toolbar.directory : []} />
        {!props.embedded && <div className="qk-whiteboard-editor__identity">
          <QuireIcon name="whiteboard" size={20}/>
          <QuireTooltipRoot placement="bottom" open={showTitle}
            onOpenChange={open => setShowTitle(!!(open && heading.current && heading.current.scrollWidth > heading.current.clientWidth))}>
            <QuireTooltipTrigger asChild><h1 ref={heading}>{props.title ?? props.document.title}</h1></QuireTooltipTrigger>
            <QuireTooltipContent content={props.title ?? props.document.title} />
          </QuireTooltipRoot>
        </div>}
        <div className="qk-whiteboard-editor__toolbar">
          <QuireToolbar label={text.files} variant="plain" align="start" overflow="scroll" preserveFocus items={toolbar.toolbar}
            onExecute={event => execute(event.value)}/>
        </div>
        {layout.history && <div className="qk-whiteboard-editor__history"><BoardToolbar toolbar={layout.history} /></div>}
        {(!props.embedded || props.actions) && <div className="qk-whiteboard-editor__actions">
          {!draft && !props.embedded && (props.status || readOnly || dirty) && <span className="qk-whiteboard-editor__status" role="status">
            {props.status ?? (readOnly ? text.readOnly : text.unsaved)}
          </span>}
          {props.ai&&!readOnly&&engine&&<QuireButton variant="ghost" aria-label={text.assistant} aria-pressed={assistant} onPointerEnter={prepareAssistant} onFocus={prepareAssistant} onClick={()=>toggleAssistant(!assistant)} leading={<QuireIcon name="bot" />}>AI</QuireButton>}
          {props.library && engine && !readOnly && !props.library.access?.aborted && <QuireIconButton data-book-launch variant="ghost"
            label={bookMessages(locale).title} title={bookMessages(locale).title} onClick={()=>setFilesOpen(true)}><QuireIcon name="folderOpen"/></QuireIconButton>}
          {props.actions}
        </div>}
      </header>}
      <input ref={input} type="file" hidden disabled={readOnly} accept={whiteboardAccept(engine)} onChange={async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file && engine && !readOnly && !task.busy) {
          if (await insertWhiteboardTopics(engine, file) || input.current?.disabled !== false) return;
          if (dirty || draft || version.current) setPending(file);
          else replace(file);
        }
      }} />
      {props.header === false && <BoardMenu key={draft?.token ?? "files"} {...menu} files={[]} />}
      {pending && <div className="qk-whiteboard-editor__import-confirm" role="alert">
        <span>{text.importWarning}</span>
        <QuireButton variant="ghost" onClick={() => setPending(undefined)}>{text.keep}</QuireButton>
        <QuireButton variant="outline" disabled={readOnly || task.busy} onClick={() => replace(pending)}>{text.replace}</QuireButton>
      </div>}
      <div className="qk-whiteboard-editor__workspace">
        <div ref={host} className="qk-whiteboard-editor__surface"/>
        {Object.entries(layout.portals).map(([group, items]) => <BoardControls key={group} controls={items} />)}
        {pageTask && <PageActions key={pageTask.kind} task={pageTask} />}
        {context && <QuireMenu key={context.id} open anchorPoint={context.point} items={context.items}
          ariaLabel={context.label} placement={context.placement} width={context.width} initialFocus="menu"
          onSelect={context.select} onOpenChange={open => { if (!open) context.close(); }}/>}
        {started&&props.ai&&engine&&!readOnly&&<Assistant open={assistant} finish={()=>{toggleAssistant(false);setStarted(false);}} key={attempt} retry={()=>retry(n=>n+1)} runtime={engine} theme={props.theme??inherited} locale={locale} close={()=>toggleAssistant(false)}/>}
        {((!engine && !error) || recovery?.working) && <div className="qk-whiteboard-editor__loading" role="status">{recovery?.working ? text.processingDraft : text.loading}</div>}
        {(error || task.error) && <QuireAlert className="qk-whiteboard-editor__error" color="danger" role="alert" closable description={error?.message ?? task.error}/>}
      </div>
      {props.header !== false && <footer className="qk-whiteboard-editor__footer">
        {status ? <span className="qk-whiteboard-editor__backup" data-failed={recovery?.state?.status === "unavailable" || undefined} role="status">{status}</span> : props.embedded && book ? <span className="qk-whiteboard-editor__scope">{text.embedHint}</span> : props.hints !== false && <>
          <span className="qk-whiteboard-editor__hint">{text.hint}</span>
          <span className="qk-whiteboard-editor__touch">{text.touchHint}</span>
        </>}
        <QuireToolbar label={text.view} items={toolbar.viewport} preserveFocus onExecute={event => execute(event.value)}/>
      </footer>}
    </section>
    {filesOpen && props.library && engine && <BookShelf options={props.library} source={engine} title={props.document.title} locale={locale} dismiss={dismissFiles}>
      {(page,ready,change)=><PageEditor key={page.key} document={page.document} {...(props.theme ? {theme:props.theme} : {})} locale={locale} header={false} bookPage={page.info}
        extensions={page.extensions} fileSource={props.fileSource} fileRelations={props.fileRelations} embedOrigins={props.embedOrigins} onReady={ready} onChange={change}/>}
    </BookShelf>}
  </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>;
});
const PageEditor=WhiteboardEditor;
