import { ClassicBlocks } from "../blocks/rail";
import type { ClassicRibbonModel } from "../types";
import { createPortal } from "react-dom";
import { classicMobileTab } from "@quirekit/classic-editor/shared";
import { MobileBar, MobileHistory } from "../mobile/bar";
import { FontContext } from "../text/host";
import { useContext, useId, useState, useLayoutEffect, useMemo } from "react";
import { useEditorState, useTextTools } from "@quirekit/core-react";
import { bindEditorToolbar, EditorLinkForm, editorToolLabels, projectHistoryTools, type EditorLinkDraft } from "@quirekit/editor-ui-react";
import type { LinkInsertionAttributes } from "@quirekit/extension-link";
import { EditorSymbolPicker, EditorToolDialog } from "@quirekit/editor-ui-react";
import { useDocumentSearch } from "./search";
import { classicEditorIconRegistry } from "@quirekit/classic-editor/icons";
import { QuireIconProvider, QuireTabs, QuireToolbar, useQuireNarrowLayout, type QuireKitToolbarEntry } from "@quirekit/ui-react";
import { homeTools, insertTools, perform } from "./commands";
import { createRibbonFocus } from "./focus";
import { faces, FormatControl, readAppearance, sameAppearance } from "./format";
import { Files } from "./files";
import { createPages, createPagination } from "../pages";
import { classicCanvasView, classicSvgView, resolveBuiltinClassicEditorMessage } from "@quirekit/classic-editor/shared";
import { useQuireKitTheme, defaultTheme } from "@quirekit/ui-react";
import type { RibbonProps } from "./types";

/** @param props - Editor and per-host file and display policies. @returns A single responsive ribbon for both hosts. */
export function ClassicRibbon(props: RibbonProps) {
  const { editor, options, workspace, en, backend, switchView } = props;
  const id = useId();
  const theme = useQuireKitTheme() ?? defaultTheme;
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const {compact, editHost} = props;
  const focus = useMemo(() => createRibbonFocus(editor,root), [editor,root]);
  const small = useQuireNarrowLayout(workspace ? null : root, 620);
  const narrow = compact || small;
  const [panel, setPanel] = useState<string | null>(null);
  const [tab, setTab] = useState("home");
  useLayoutEffect(() => {
    if (!compact) setPanel(null);
  }, [compact]);
  const [error, report] = useState("");
  const [link, setLink] = useState<EditorLinkDraft>();
  const [target, setTarget] = useState<typeof editor.state>();
  const {filename:title, setFilename} = props;
  const fontLibrary = useContext(FontContext)?.runtime.fontLibrary;
  const mountedFamilies = options.mountedFamilies ?? (fontLibrary?.mountedFamilies.length ? fontLibrary.mountedFamilies : undefined);
  const fontFamilies = useMemo(() => options.fontFamilies ?? mountedFamilies?.map(font => font.family) ?? faces,
    [options.fontFamilies,mountedFamilies]);
  const disabled = !!options.readOnly;
  const search = useDocumentSearch(editor, en, disabled);
  const locale = en ? "en" : "zh-CN";
  const [symbols, setSymbols] = useState(false);
  const tabs = [
    {value:"home",label:en ? "Home" : "开始",panelId:id},
    {value:"insert",label:en ? "Insert" : "插入",panelId:id},
    ...(switchView ? [{value:"view",label:en ? "View" : "视图",panelId:id}] : [])
  ];
  const mode = options.preset ? {value:tab} : tabs.find(item => item.value === tab) ?? tabs[0]!;
  const current = useEditorState(mode.value === "home" || mode.value === "insert" ? editor : null, readAppearance, sameAppearance);
  const {flags,items:marks} = useTextTools(mode.value === "home" ? editor : null,disabled,en);
  const view: QuireKitToolbarEntry[] = [
    {value:"canvas",kind:"toggle",label:"Canvas",text:"Canvas",icon:"fileText",pressed:backend === "canvas"},
    {value:"svg",kind:"toggle",label:"SVG",text:"SVG",icon:"fileCode",pressed:backend === "svg"}
  ];
  const tools = mode.value === "view" ? (switchView ? view : []) : !current ? [] : (mode.value === "insert" ? insertTools(en,current.linked)
    : homeTools(flags ? projectHistoryTools(flags,disabled,editorToolLabels(en)) : [],marks,current,en,narrow))
    .map(item => disabled && item.value !== "search" ? {...item,disabled:true} : item);
  /** @param value - Current action from the ribbon. */
  function execute(value: string): void {
    if (editor.isDestroyed) return;
    if (value === "canvas" || value === "svg") { switchView?.(value); return; }
    if (value === "search") { search.open(); return; }
    if (disabled || !editor.isEditable) return;
    if (value === "symbols") { setSymbols(true); return; }
    if (value !== "link") return perform(editor, value, en);
    const {from, to} = editor.state.pm.selection;
    setTarget(editor.state);
    setLink({ mode:"external", text:editor.state.doc.textBetween(from,to), href:String(editor.getAttributes("link").href ?? ""), bookmark:null });
  }
  /** @param value - New session name from the file menu or inline title. */
  function rename(value: string): void {
    if (!value.trim()) return;
    setFilename(value.trim());
    options.onRename?.(value.trim());
  }
  const base: ClassicRibbonModel = {tabs, items:tools, execute};
  const Product = options.preset?.Ribbon;
  /** @param model - Current product tools. @returns Shared responsive chrome. */
  function render(model: ClassicRibbonModel) {
    const choices = model.tabs.map(item => ({...item,panelId:id}));
    const selected = choices.find(item => item.value === tab) ?? choices[0]!;
    const toolbar = bindEditorToolbar(model.items, options.toolbarPlugins, selected.value, disabled);
    const entries = !narrow && model.arrange ? model.arrange(toolbar.items) : toolbar.items;
    const executeTool = (value:string) => {
      if (editor.isDestroyed) return Promise.resolve();
      return Promise.resolve().then(() => {
        if (!editor.isDestroyed) return toolbar.execute(editor,value,model.execute);
      }).catch(reason => {report(String(reason)); options.onError?.(reason);});
    };
    const renderItem: NonNullable<ClassicRibbonModel["renderItem"]> = scope => model.renderItem?.(scope) ?? (current &&
      <FormatControl {...props} current={model.effective ? {...current,...model.effective} : current} scope={scope} script={model.fontScript ?? 0}/>);
    const navigation = !compact && <div className="qk-scrollbars qk-classic-editor__task-center">
      <QuireTabs className="qk-classic-editor__ribbon-tabs" label={en ? "Ribbon" : "功能区"} items={choices} value={selected.value} onValueChange={setTab} renderPanels={false}/>
    </div>;
    return <QuireIconProvider registry={classicEditorIconRegistry}><header ref={setRoot} className="qk-classic-editor__header qk-layout-fixed">
      <div className="qk-classic-editor__task-navigation" data-compact={narrow || undefined} data-embedded={!workspace || undefined}>
        {workspace ? <Files {...props} name={title} narrow={narrow} properties={model.openProperties} rename={rename} report={report}
          history={compact && <MobileHistory editor={editor} en={en} execute={executeTool}/>}>{navigation}</Files> : navigation}
      </div>
      {error && <div role="alert">{error}</div>}
      {compact ? editHost && createPortal(<MobileBar owner={editHost.ownerDocument} editor={editor} en={en} panel={panel}
        change={value => { setPanel(value); setTab(classicMobileTab(value)); }}
        model={{...model,items:toolbar.items,execute:executeTool,renderItem}}/>, editHost) : <section className="qk-classic-editor__ribbon" data-compact={narrow || undefined}
        aria-label={resolveBuiltinClassicEditorMessage(en?"en":"zh-CN","documentRibbon")}>
        <div className="qk-classic-editor__ribbon-panels"><div role="tabpanel" id={id} aria-label={selected.label}>
        <QuireToolbar label={selected.label} variant="outlined" align={options.preset ? "center" : "start"} preserveFocus items={entries}
          className="qk-classic-editor__ribbon-panel" mode={narrow ? "mobile" : "desktop"} overflow={narrow ? "collapse" : "menu"}
          popupPresentation={narrow ? "bottom" : "anchored"} onExecute={event => { void executeTool(event.value).then(focus.executed); }} onOpenChange={focus.openChange}
          {...model.renderers && {renderers:model.renderers,context:model.rendererContext}} renderItem={renderItem} {...model.renderContent && {renderContent:model.renderContent}} />
        </div></div>
      </section>}
    </header>
      {!compact && root && !disabled && <ClassicBlocks {...{editor,en,model,root}} tools={options.preset?.blockTools}/>}
    </QuireIconProvider>;
  }
  return <>
    {Product ? <Product paper={props.pagination.paper} setDocumentSidebar={props.pagination.setSidebar} createSnapshot={(mount, document) => {
      // The reader shares the viewport, never the source pagination or selection callbacks.
      const runtime = createPages(mount, theme, props.hints, en, props.media, createPagination(), options.preset?.documentPages);
      const adapter = backend === "svg" ? classicSvgView(theme, runtime)
        : classicCanvasView(theme, runtime.scrollViewport, runtime);
      return editor.createReadOnlySnapshot({document, viewAdapters:adapter.viewAdapters ?? []});
    }} {...workspace && !narrow && {outline:props.outline,toggleOutline:props.toggleOutline} } {...{editor,tasks:props.tasks,en,workspace,narrow,disabled,tab,base,render,sidebarHost:props.sidebarHost,rulerHost:props.rulerHost,statusHost:props.statusHost,hints:props.hints,media:props.media,fontFamilies,...mountedFamilies && {mountedFamilies},...fontLibrary && {fontLibrary,onFontError:(reason:unknown) => {report(String(reason));options.onError?.(reason);}}}} select={setTab}/> : render(base)}
    {search.panel}
    {symbols && <EditorToolDialog show locale={locale} title={en ? "Symbol" : "符号"} onClose={() => setSymbols(false)} maskClosable>
      <EditorSymbolPicker disabled={disabled} onSelect={symbol => {
        if (!disabled && !editor.isDestroyed && editor.isEditable) editor.commands.insertContent(symbol);
        setSymbols(false);
      }}/>
    </EditorToolDialog>}
    {link && <EditorToolDialog show locale={locale} title={en ? "Link" : "链接"} onClose={() => setLink(undefined)} maskClosable>
        <EditorLinkForm value={link} bookmarks={[]} onChange={setLink} disabled={disabled} onSubmit={draft => {
          if (!editor.isDestroyed && editor.isEditable && target?.doc === editor.state.doc
            && target.pm.selection.eq(editor.state.pm.selection)) {
            const attrs: LinkInsertionAttributes = {href:draft.href, ...(draft.text && {text:draft.text})};
            if (current?.linked ? editor.commands.updateLink(attrs) : editor.commands.insertLink(attrs)) editor.commands.focus();
          }
          setLink(undefined);
        }}/>
    </EditorToolDialog>}
  </>;
}
