import { useEffect, useRef, useState, type ForwardedRef } from "react";
import { QuireLocaleProvider, QuireThemeProvider, defaultTheme, useQuireKitLocale, useQuireKitTheme, type QuireKitTheme, type QuireKitToolbarEntry } from "@quirekit/ui-react";
import { bindEditorToolbar, graphZoom, projectCanvasZoomTools, projectHistoryTools } from "@quirekit/editor-ui/workspace";
import { useEditorSurface } from "./mount";
import { EditorWorkspace } from "./workspace";
import type { EditorGraphEngine, EditorGraphWorkspaceScope, EditorGraphMount, EditorGraphProps, EditorGraphState, EditorWorkspaceProps } from "./types";

/** @param en - Current UI language. @returns Phrases common to document and graphic workspaces. */
export function editorToolLabels(en: boolean) {
  return en ? { undo: "Undo", redo: "Redo", zoomOut: "Zoom out", zoomReset: "Reset to 100%", zoomIn: "Zoom in", fit: "Fit to canvas" }
    : { undo: "撤销", redo: "重做", zoomOut: "缩小", zoomReset: "恢复 100%", zoomIn: "放大", fit: "适应画布" };
}

/**
 * @param props - Source and host integrations.
 * @param ref - Product command API.
 * @param adapter - Engine-specific selection projection, mutations and colors.
 * @returns A responsive graph workspace with independent input and history.
 */
export function useGraphWorkspace<Source, State extends EditorGraphState, Engine extends EditorGraphEngine<State>>(
  props: EditorGraphProps<Source, Engine>, ref: ForwardedRef<Engine>, adapter: {
    name: (en: boolean) => string;
    create: (options: EditorGraphMount<Source, State>, theme: QuireKitTheme) => Promise<Engine>;
    appearance: (instance: Engine, theme: QuireKitTheme) => void | Promise<void>;
    selection: (state: State) => string;
    tools: (state: State, disabled: boolean, en: boolean) => readonly QuireKitToolbarEntry[];
    /** Report failures inside the product workspace, preserving the default alert for other hosts. */
    workspaceErrors?: boolean;
    renderWorkspace?: (scope: EditorGraphWorkspaceScope<State, Engine>) => React.ReactNode;
    renderItem?: (scope: Parameters<NonNullable<EditorWorkspaceProps["renderItem"]>>[0], state: State, en: boolean) => React.ReactNode;
    readOnlyAction?: (action: string) => boolean;
    execute: (instance: Engine, action: string, payload: unknown, locale: string, theme: QuireKitTheme) => unknown;
  }
) {
  const inherited = useQuireKitTheme(), language = useQuireKitLocale();
  const theme = props.theme ?? inherited ?? defaultTheme, locale = props.locale ?? language;
  const en = locale.startsWith("en"), labels = editorToolLabels(en);
  const [state, setState] = useState<State>();
  const [revision, setRevision] = useState(0);
  const project = useRef(adapter.selection);
  useEffect(() => { project.current = adapter.selection; }, [adapter.selection]);
  const previous = useRef("");
  const mountedTheme = useRef(theme);
  const { host, engine, error, run } = useEditorSurface(props, ref, async ({ container, signal, current }, report) => {
    previous.current = "";
    mountedTheme.current = theme;
    /** @param next - Ignore panning and layout ticks that do not affect visible controls. */
    function publish(next: State): void {
      if (signal.aborted) return;
      const key = [next.canUndo, next.canRedo, next.readOnly, next.composing, next.busy, next.presenting,
        Math.round(next.scale * 100), next.scale <= .1, next.scale >= 3, project.current(next)].join("/");
      if (previous.current !== key) { previous.current = key; setState(next); }
    }
    const instance = await adapter.create({ container, document: props.document, signal, locale, readOnly: !!props.readOnly,
      onChange: count => {
        if (signal.aborted) return;
        if (adapter.renderWorkspace) setRevision(version => version + 1);
        current().onChange?.(count);
      }, onStateChange: publish,
      onError: report
    }, theme);
    if (!signal.aborted) publish(instance.getState());
    return instance;
  });
  useEffect(() => {
    // Graph engines may drop the active selection even when switching back to their current mode.
    run(instance => { if (instance.getState().readOnly !== !!props.readOnly) instance.setReadOnly(!!props.readOnly); });
  }, [engine, props.readOnly]);
  useEffect(() => { run(instance => instance.setLocale(locale)); }, [engine, locale]);
  useEffect(() => {
    if (!engine || mountedTheme.current === theme) return;
    mountedTheme.current = theme;
    run(instance => adapter.appearance(instance, theme));
  }, [engine, theme]);

  const blocked = !engine || !!state?.busy || !!state?.composing;
  const locked = blocked || !!props.readOnly || !!state?.readOnly || !!state?.presenting;
  const tools = state && props.header !== false ? adapter.tools(state, locked, en) : [];
  const items = state && props.header !== false && !adapter.renderWorkspace ? [
    ...projectHistoryTools(state, locked, labels), ...tools,
    ...projectCanvasZoomTools(state.scale, blocked, labels),
    { value: "fit", icon: "maximize", label: labels.fit, disabled: blocked }
  ] : tools;
  const toolbar = bindEditorToolbar(items, props.toolbarPlugins, "home", !!locked);
  /** @param action - Toolbar intent. @param payload - Custom field value retained by the component library. */
  function execute(action: string, payload?: unknown): void {
    run(instance => {
      const live = instance.getState();
      if (live.busy || live.composing) return;
      return toolbar.execute(instance, action, value => {
        if (value === "fit") return instance.fit();
        if (value === "zoom-in" || value === "zoom-out" || value === "zoom-reset") return instance.setZoom(graphZoom(live.scale, value));
        if ((props.readOnly || live.readOnly || live.presenting) && !adapter.readOnlyAction?.(value)) return;
        if (value === "undo" || value === "redo") return instance.execute(value);
        return adapter.execute(instance, value, payload, locale, theme);
      });
    });
  }
  if (adapter.renderWorkspace) {
    return <QuireLocaleProvider locale={locale}><QuireThemeProvider theme={theme}>
      <div className="qk-layout-fill qk-layout-column qk-layout-clip" style={{height: props.height}}>
        {!adapter.workspaceErrors && error && <div role="alert">{error.message}</div>}
        {adapter.renderWorkspace({ engine, state, host, locale, theme, ...adapter.workspaceErrors && error && {error},
          items: props.header === false ? [] : toolbar.items,
          blocked, locked, revision, execute, run })}
      </div>
    </QuireThemeProvider></QuireLocaleProvider>;
  }
  return <EditorWorkspace label={props.title ?? adapter.name(en)} locale={locale} theme={theme} height={props.height}
    items={props.header === false ? undefined : toolbar.items} onAction={execute} renderItem={scope => state && adapter.renderItem?.(scope, state, en)} status={error && <div role="alert">{error.message}</div>}>
    <div ref={host} aria-busy={!engine && !error} className="qk-layout-fill qk-layout-clip" />
  </EditorWorkspace>;
}
