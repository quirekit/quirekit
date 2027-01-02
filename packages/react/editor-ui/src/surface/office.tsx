import { officeHistoryActions } from "../office/history";
import { useLayoutEffect, useReducer, useMemo, useState, type ForwardedRef } from "react";
import { QuireOverlayProvider, useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { bindEditorToolbar, resolveEditorEmbedding, officeTabs, officeTheme, projectHistoryTools, themeInScheme, type OfficeProduct } from "@quirekit/editor-ui/workspace";
import { useEditorSurface } from "./mount";
import { editorToolLabels } from "./graph";
import { OfficeHeader } from "./header";
import { EditorWorkspace } from "./workspace";
import type { EditorEmbeddingProps, EditorMount, EditorSurfaceProps, OfficeWorkspaceSpec, OfficeSession } from "./types";

/**
 * @param props - Product source and live callbacks.
 * @param ref - Imperative session ref.
 * @param mount - Owns the product's view, change delivery and disposal.
 * @param product - Optional built-in task strip.
 * @param layout - Optional product-specific width threshold or a complete layout observer.
 * @returns A single toolbar, language and command boundary for Office views.
 */
export function useOfficeWorkspace<Session extends OfficeSession, Props extends EditorSurfaceProps<unknown, Session> & EditorEmbeddingProps>(
  props: Props, ref: ForwardedRef<Session>, mount: (scope: EditorMount<Props>) => Session | Promise<Session>, product?: OfficeProduct,
  layout?: { compactLimit: (host:HTMLElement)=>number }
    | { observeCompact: (host: HTMLElement, update: (compact: boolean) => void) => () => void }
) {
  const { engine, host, error, run } = useEditorSurface(props, ref, mount);
  const [root, observe] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => { observe(host.current?.closest<HTMLElement>(".qk-editor-workspace") ?? null); }, [host]);
  const limit = layout && "compactLimit" in layout && root ? layout.compactLimit(root) : 620;
  const observeCompact = layout && "observeCompact" in layout ? layout.observeCompact : undefined;
  const [observed, change] = useState(false);
  useLayoutEffect(() => root && observeCompact ? observeCompact(root,change) : undefined,[root,observeCompact]);
  const measured = useQuireNarrowLayout(observeCompact ? null : root, limit);
  const compact = observeCompact ? observed : measured;
  const [language, setLanguage] = useState<string>();
  useLayoutEffect(() => {setLanguage(undefined);}, [props.locale]);
  const [picked, setScheme] = useState<"light" | "dark">();
  useLayoutEffect(() => {setScheme(undefined);}, [props.colorScheme]);
  const scheme = picked ?? props.colorScheme;
  const parent = useQuireKitLocale(), locale = language ?? props.locale ?? parent, en = locale.startsWith("en");
  const [, render] = useReducer((v: number) => v + 1, 0);
  useLayoutEffect(() => engine?.subscribe(render), [engine]);

  const [active, setActive] = useState<string>();
  const [expanded, expandRibbon] = useState(false);
  const first = product ? officeTabs[product][0][0] : "home";
  const tab = active ?? first;
  const theme = useMemo(() => {
    const base = props.theme ?? (product && officeTheme(product));
    return base && themeInScheme(base, scheme);
  }, [props.theme, product, scheme]);

  /** @param spec - Active entry projection and product actions. @returns Shared responsive work area. */
  function workspace(spec: OfficeWorkspaceSpec<Session>) {
    const locked = !!(props.readOnly || spec.locked);
    const hasHistory = officeHistoryActions(spec.tools).length > 0;
    const history = engine && !hasHistory && (tab === first || product === "pptx" || ((product === "sheet" || !!spec.mobileBar) && compact)) ? projectHistoryTools({ canUndo: engine.canUndo(), canRedo: engine.canRedo() }, locked, editorToolLabels(en)) : [];
    const toolbar = bindEditorToolbar([...history, ...spec.tools ?? []], props.toolbarPlugins, tab, locked);
    const label = props.title ?? spec.label;
    const embedding = resolveEditorEmbedding(props.embedded);
    const show = props.header !== false && !!engine;
    /** @param key - Stable toolbar command. @param payload - Optional renderer value.
     * @param nativeEvent - Original UI activation when dispatched by the toolbar. */
    function execute(key: string, payload?: unknown, nativeEvent?: Event) {
      run(instance => toolbar.execute(instance, key, value => {
        if (value === "undo" || value === "redo") return !locked && instance[value]();
        return spec.execute?.(instance, value, payload, nativeEvent);
      }));
    }
    const content = <EditorWorkspace compact={observeCompact ? compact : undefined} {...product === "ofd" && {className:"ofd-app qk-scrollbars bg-qk-surface-workspace text-qk-text-primary qk-type-body"}}
      {...product === "pptx" && {className:"pptx-app qk-scrollbars qk-type-body"}}
      {...product === "sheet" && {parts:{body:"qe-main"}}}
      {...product === "pdf" && {className:"pdf-app",parts:{body:"pdf-body",center:"pdf-page-viewport"}}}
      label={label} locale={locale} theme={theme} height={props.height}
      viewportHeader={show && spec.viewportHeader}
      header={show && embedding.header && !spec.hideRibbon && product && <OfficeHeader embedding={embedding} narrow={compact} expanded={expanded} toggle={expandRibbon} {...{product,label,en,tab,execute}} change={setActive} items={toolbar.items}
        labels={spec.labels} taskRow={spec.taskRow} tabs={spec.tabs} contextTabs={spec.contextTabs} bottomBar={compact && !!spec.mobileBar} hideTools={spec.hideTools} mobileAction={spec.mobileAction} toolbarLayout={spec.toolbarLayout} mobileTools={spec.mobileTools} fileActions={spec.fileActions} headerActions={spec.headerActions} renderItem={spec.renderItem} renderContent={spec.renderContent}
        files={spec.files && {...spec.files,...embedding.embedded && {embedded:true},modified:spec.files.modified ?? engine.canUndo()}} setLanguage={setLanguage}
        dark={theme?.scheme === "dark"} toggleTheme={() => setScheme(theme?.scheme === "dark" ? "light" : "dark")}/>}
      items={show && !product ? toolbar.items : undefined} onAction={execute}
      actions={show && spec.actions} start={show && spec.start} end={show && spec.end} footer={show && compact && spec.mobileBar ? <>{spec.footer}{spec.mobileBar(toolbar.items,execute)}</> : show && spec.footer}
      status={error && <div role="alert">{error.message}</div>}>
      <div ref={host} aria-busy={!engine && !error} hidden={!!spec.children} className="qk-layout-fill" />
      {spec.children}
      {spec.overlay}
    </EditorWorkspace>;
    // Keep menus in the product's theme and fullscreen boundary. A mobile sheet
    // has its own coordinate space above the on-screen keyboard.
    if (!product || product === "sheet") return content;
    const sheets = compact && spec.mobileOverlay;
    const target = sheets || root;
    return <QuireOverlayProvider {...target && {target}} strategy={sheets ? "absolute" : "fixed"}>{content}</QuireOverlayProvider>;
  }
  return { engine, locale, en, compact, theme, workspace, run, tab, selectTab:setActive, expanded, expandRibbon };
}
