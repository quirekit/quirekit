import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireContextMenu, QuireIcon, QuireIconButton, QuireToolbar, useQuireNarrowLayout } from "@quirekit/ui-react";
import { initialMindEditorState, mindEditorError, mindEditorToolbar, mindCanvasShortcut, prepareMindWorkspaceContext, mindEditorTranslator, mindEditorViewportToolbar, mindWorkspaceContext } from "@quirekit/mind-editor/controls";
import { Outline } from "./navigation/outline";
import { Overview } from "./navigation/overview";
import { SelectionToolbar } from "./selection/toolbar";
import { MindFeedback, MindReport } from "./files/feedback";
import { Panel } from "./panels/panel";
import { MindSearchBar } from "./search";
import type { MindWorkspaceProps } from "./types";

/** @param props - Active document session. @returns The native topic workspace and its independent view controls. */
export function MindWorkspace(props: MindWorkspaceProps) {
  const { state, engine, host, options, blocked, execute, outline, close, panel, file } = props;
  const [failure,setFailure] = useState("");
  const [dismissed, dismiss] = useState<Error>();
  const engineFailure = props.error && props.error !== dismissed ? mindEditorError(props.error, props.locale) : "";
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const compact = useQuireNarrowLayout(toolbar);
  const t = useMemo(() => mindEditorTranslator(props.locale), [props.locale]);
  const visible = state ?? initialMindEditorState(options.document, options.readOnly);
  const title = (options.title ?? state?.rootText ?? options.document.root.text).trim() || t("untitledMap");
  const failedControl = useRef<HTMLElement | null>(null);
  const report = useCallback((reason: unknown, target?: HTMLElement | null) => {
    failedControl.current = target ?? null;
    setFailure(mindEditorError(reason, props.locale));
    options.onError?.(reason);
  }, [props.locale, options.onError]);
  const controls = engine && state ? {...props, engine, state, t, close, report} : undefined;
  const context = state ? mindWorkspaceContext(state, !blocked, t, options.topicActions) : [];
  /** @returns The active canvas input if its document is still mounted. */
  function restoreFocus() {
    if (!engine || !host.current?.isConnected || engine.getState().composing) return null;
    engine.focus();
    return host.current.ownerDocument.activeElement as HTMLElement | null;
  }
  const wasFile = useRef(false);
  useLayoutEffect(() => {
    if (wasFile.current && !panel && !props.conversion?.diagnostics.length) restoreFocus();
    wasFile.current = panel === "files";
  },[panel,props.conversion]);
  return <section ref={setRoot} lang={props.locale} className="qk-mind-editor qk-scrollbars" aria-label={`Quire Mind · ${title}`} aria-busy={!engine && !props.error}>
    {options.header !== false && <header className="qk-mind-editor__header">
      <div className="qk-mind-editor__identity">
        <QuireIcon name="mindMap" size={20} className="qk-mind-editor__brand-icon"/><h1>Quire Mind</h1>
        <span className="qk-mind-editor__identity-divider" aria-hidden="true"/>
        <span className="qk-mind-editor__document-title" title={title}>{title}</span>
      </div>
      <div className="qk-mind-editor__header-actions">{options.actions}</div>
    </header>}
    <div ref={setToolbar} className="qk-mind-editor__toolbar" onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
      <input type="file" ref={props.input} hidden aria-label={t("importFile")} accept=".qmind,.json,.xmind,.md,.markdown,.txt,application/json,text/markdown,text/plain"
      onChange={event => {
        const chosen = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (chosen && !props.locked) props.openFile(chosen);
      }}/>
      <QuireToolbar label={t("toolbarLabel")} items={state ? props.items : mindEditorToolbar(visible, false, t)} variant="outlined" align="start" preserveFocus
        overflow="collapse" overflowRestoreFocus={!searchOpen} popupPresentation={compact ? "bottom" : "anchored"} className="qk-mind-editor__format-toolbar" onExecute={event => execute(event.value,event.payload)}/>
    </div>
    <MindReport t={t} report={props.conversion} close={props.dismissConversion} finalFocusEl={restoreFocus}/>
    <MindFeedback t={t} message={failure || engineFailure} title={t("failed")} close={() => { setFailure(""); dismiss(props.error); }}
      finalFocusEl={() => failedControl.current?.isConnected ? failedControl.current : restoreFocus()}/>
    <div className="qk-mind-editor__workspace">
      {outline && controls && <Outline {...controls} contextItems={context} close={() => props.toggleOutline(false)}/>}
      <div ref={props.canvas} className="qk-mind-editor__canvas" inert={panel === "files"}
        onContextMenuCapture={event => prepareMindWorkspaceContext(engine,blocked,event)}
        onKeyDownCapture={event => {
          const intent = mindCanvasShortcut(event.nativeEvent,!!state?.composing);
          if (!intent) return;
          event.preventDefault(); event.stopPropagation();
          if (intent === "find") execute("find");
          else execute("pointer:marquee",intent);
        }}>
        <QuireContextMenu label={t("contextLabel")} items={context} width="300px" className="qk-mind-editor__context"
          onFocus={event => { if (event.target === event.currentTarget && !state?.editingText && !state?.composing) engine?.focus(); }}
          onSelect={execute} trigger={<div ref={host} className="qk-mind-editor__surface"/>}/>
        {!engine && !props.error && <div className="qk-mind-editor__loading">{t("opening")}</div>}
        {!outline && engine && <div className="qk-mind-editor__outline-reopen"
          onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
          <QuireIconButton variant="ghost" size="sm" label={t("openOutline")} title={t("openOutline")} onClick={() => props.toggleOutline(true)}>
            <QuireIcon name="panelLeftOpen"/>
          </QuireIconButton>
        </div>}
        {controls && props.overview && <Overview {...controls} close={() => execute("overview")}/>}
        {controls && !state?.readOnly && <SelectionToolbar {...controls} compact={compact}/>}
        <MindSearchBar onOpenChange={setSearchOpen} engine={engine} state={state} revision={props.revision} locale={props.locale} t={t} root={root} viewport={props.canvas.current}
          request={props.find} showPanel={props.showPanel} report={report}/>
      </div>
      {panel && controls && <Panel {...controls} panel={panel} file={file}/>}
    </div>
    <footer className="qk-mind-editor__footer">
      <span className="qk-mind-editor__hint" role="status">{props.notice || (state && state.selectedCount > 1 ? t("selectedCount",{count:state.selectedCount}) : "")}</span>
      <div className="qk-mind-editor__navigation" onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
        <QuireToolbar label={t("canvasView")} items={mindEditorViewportToolbar(visible,!blocked,t)} preserveFocus align="start"
          onExecute={event => execute(event.value)}/>
      </div>
    </footer>
  </section>;
}
