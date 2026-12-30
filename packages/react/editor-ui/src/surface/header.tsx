import { officeHistoryActions } from "../office/history";
import { useId, useRef, useState } from "react";
import { QuireIcon, QuireIconButton, QuireTabs, QuireToolbar, type QuireKitToolbarEntry } from "@quirekit/ui-react";
import { officeFileEntries, officeHeaderParts, officeTabs, type OfficeProduct, type ResolvedEditorEmbedding } from "@quirekit/editor-ui/workspace";
import { EditorUIDocumentTitle, EditorUISaveStatus } from "../workspace/controls";
import { EditorUIFileMenu } from "../workspace/file";
import { OfficeActions, OfficeFiles } from "../office/files";
import { EditorUIHostSlot } from "../workspace/host-slot";
import type { OfficeWorkspaceSpec } from "./types";

/** @param props - Product navigation and already-authorized commands. @returns One accessible native title bar and task panel. */
export function OfficeHeader({embedding, product, narrow, expanded, toggle, label, labels, en, tabs, taskRow, contextTabs, tab, change, items, toolbarLayout, mobileTools, bottomBar, hideTools, mobileAction, headerActions, fileActions, execute, renderItem, renderContent, files, setLanguage, dark, toggleTheme}: {
  embedding: ResolvedEditorEmbedding; product: OfficeProduct; narrow: boolean; label: string; en: boolean; tab: string; change: (key: string) => void;
  items: readonly QuireKitToolbarEntry[]; execute: (key: string, payload?: unknown, nativeEvent?: Event) => void;
  hideTools?:boolean | undefined; bottomBar: boolean; expanded:boolean; toggle:(expanded:boolean)=>void;
  labels: OfficeWorkspaceSpec<unknown>["labels"];
  taskRow: string | undefined;
  headerActions: OfficeWorkspaceSpec<unknown>["headerActions"];
  mobileAction: OfficeWorkspaceSpec<unknown>["mobileAction"];
  mobileTools: OfficeWorkspaceSpec<unknown>["mobileTools"];
  toolbarLayout: OfficeWorkspaceSpec<unknown>["toolbarLayout"];
  contextTabs: OfficeWorkspaceSpec<unknown>["contextTabs"];
  tabs: OfficeWorkspaceSpec<unknown>["tabs"]; fileActions: OfficeWorkspaceSpec<unknown>["fileActions"];
  renderContent: OfficeWorkspaceSpec<unknown>["renderContent"];
  renderItem: OfficeWorkspaceSpec<unknown>["renderItem"]; files: OfficeWorkspaceSpec<unknown>["files"];
  setLanguage: (language:string) => void; dark:boolean; toggleTheme:()=>void;
}) {
  const id = useId();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const sheet = product === "sheet";
  const Frame = sheet ? "header" : "div";
  const Row = sheet ? "nav" : "header";
  const pdf = product === "pdf";
  const pptx = product === "pptx";
  const mobileSheet = sheet && narrow;
  const contextual = contextTabs ?? [];
  const choices = [
    ...contextual.filter(item => item.placement !== "end"),
    ...officeTabs[product].filter(([value]) => !tabs || tabs.includes(value))
      .map(([value, zh, english]) => ({ value, label:labels?.task?.(zh) ?? (en ? english : zh) })),
    ...contextual.filter(item => item.placement === "end")
  ].map(({value,label}) => ({value,label,panelId:id}));
  const current = choices.find(item => item.value === tab) ?? choices[0]!;
  const menu = fileActions?.map(({value,label,icon,disabled}) => ({value,label,...icon && {icon},disabled:!!disabled}));
  const productLabel = labels?.product ?? (product === "sheet" ? en ? "Sheets" : "表格" : product === "pptx" ? en ? "Slides" : "演示" : product.toUpperCase());
  const parts = officeHeaderParts[product];
  const extension = officeFileEntries(product, en, "").extension;
  const history = mobileSheet ? officeHistoryActions(items) : [];
  const controls = mobileSheet ? mobileTools?.(items, !expanded && current.value === "home") ?? items.filter(item => !history.includes(item)) : items;
  const ofd = product === "ofd";
  const tasks = <QuireTabs size={mobileSheet ? "md" : "sm"} className={mobileSheet ? officeHeaderParts.sheet.mobileTabs : parts.tabs} label={labels?.tabs ?? (en ? "Ribbon" : "编辑任务")} items={choices} value={current.value}
    onValueChange={change} renderPanels={false}/>;
  const toolbar=<QuireToolbar variant={narrow && !pptx ? "plain" : "outlined"} preserveFocus
    label={labels?.toolbar ?? current.label} items={controls} {...sheet && {className:"qe-ribbon-toolbar"}}
    align={mobileSheet ? "start" : "center"} renderItem={renderItem}
    {...renderContent && {renderContent}} mode={narrow && !pptx ? "mobile" : "desktop"}
    overflow={mobileSheet ? "visible" : narrow && !pptx ? "collapse" : "scroll"}
    popupPresentation={narrow ? "bottom" : "anchored"} {...toolbarLayout} onExecute={event=>execute(event.value,event.payload,event.nativeEvent)}/>;
  const dirty = files?.modified && <EditorUISaveStatus
    className={parts.status + (ofd && files.saving ? " " + officeHeaderParts.ofd.saving : "")} data-ofd-save-mark={ofd ? "" : undefined}
    label={ofd && files.saving ? (en ? "Saving" : "正在保存") : (en ? "Unsaved changes" : "有未保存的修改")}/>;
  const identity = <>
        {pdf ? <>
          <span className={parts.brand} aria-hidden="true"><QuireIcon name={parts.icon} size={16}/></span>
          <strong>QuireKit <small>{productLabel}</small></strong><i aria-hidden="true"/>
        </> : sheet ? <>
          <div className="qe-product">
            <span className={parts.brand} aria-hidden="true"><QuireIcon name={parts.icon} size={16}/></span>
            <strong>QuireKit <span>{productLabel}</span></strong>
          </div>
          <span className="qe-identity-divider" aria-hidden="true"/>
        </> : <>
          <span className={parts.brand} aria-hidden="true"><QuireIcon name={parts.icon}/></span>
          <strong className="product-name">QuireKit <span className="text-qk-text-tertiary">{productLabel}</span></strong>
          <span className="identity-divider qk-editor-identity-divider" aria-hidden="true"/>
        </>}
        <div title={label} className={"title" in parts ? parts.title : "document-name"}>
          <EditorUIDocumentTitle filename={label} label={labels?.title ?? (en ? "File name" : "文件名")} readOnly={!files?.rename}
            {...labels?.untitled && {placeholder:labels.untitled}} {...pdf ? {maxLength:150} : {extension}} {...files?.rename && {onRename:files.rename}}/>
        </div>
  </>;
  return <Frame ref={setRoot} className={"qk-layout-fixed qk-editor-workspace__header" + (sheet ? " " + officeHeaderParts.sheet.frame : "")} data-office={product} data-ofd-flow-control={ofd ? "" : undefined} data-compact={narrow || undefined}>
    <Row {...sheet && {"aria-label":en ? "Workbook tasks" : "工作簿任务"}} className={pdf ? "pdf-header" : sheet ? "qe-task-row " + (taskRow ?? "") : ofd ? "app-header" : "pptx-header"}>
      <div className={pdf ? "pdf-identity" : sheet ? "qe-identity" : "task-left"}>
        {files ? <OfficeFiles {...{embedding,root,input,product,files,en,execute,setLanguage,mobileSheet}}/> : !!menu?.length &&
          <EditorUIFileMenu label={en ? "File" : "文件"} items={menu} onSelect={value => execute(value)}/>}
        {!embedding.embedded && !files?.embedded && (ofd || pptx ? <div className="document-identity">{identity}{dirty}</div> : <>{identity}{dirty}</>)}
        {embedding.start && <EditorUIHostSlot mount={embedding.start}/>}
      </div>
      {!mobileSheet && !bottomBar && !(sheet && hideTools) && (pdf || sheet ? tasks : <div className="task-center">{tasks}</div>)}
      <div className={pdf ? "pdf-header-actions" : sheet ? "qe-actions" : "header-actions"}>
        {history.map(action => <QuireIconButton size="md" key={action.value} label={action.label} variant="ghost" disabled={!!action.disabled}
          onClick={() => execute(action.value)}><QuireIcon name={action.value} size={20}/></QuireIconButton>)}
        {!sheet && headerActions}
        {files ? <OfficeActions {...{product,files,labels,en,dark,toggleTheme}} compact={narrow}
          execute={key => key === "open" ? input.current?.click() : execute(key)}
          showDisabled={!!fileActions?.find(item => item.value === "show")?.disabled}/> : menu?.map(action =>
          <QuireIconButton key={action.value} label={action.label} disabled={action.disabled} color="primary" variant={action.value === "show" ? "solid" : "text"}
            onClick={() => execute(action.value)}><QuireIcon name={action.icon ?? "fileText"}/></QuireIconButton>)}
        {sheet && headerActions}
        {narrow && mobileAction}
        {embedding.end && <EditorUIHostSlot mount={embedding.end}/>}
      </div>
    </Row>
    {!bottomBar && !hideTools && (pdf ? <div id={id} role="tabpanel" aria-label={current.label} className="pdf-ribbon">{toolbar}</div>
      : sheet ? <section className="qe-ribbon" data-qe-text-format="" aria-label={en ? "Workbook ribbon" : "工作簿功能区"}>
      {mobileSheet && <div className="qe-tools-switch">
        {expanded && tasks}
        <QuireIconButton size="lg" variant="ghost" aria-expanded={expanded} onClick={()=>{if(expanded)change("home");toggle(!expanded);}}
          label={expanded ? en ? "Collapse toolbar" : "收起工具栏" : en ? "Expand toolbar" : "展开工具栏"}>
          <QuireIcon name={expanded ? "chevronDown" : "layoutGrid"} size={20}/>
        </QuireIconButton>
      </div>}
      <div id={id} role={mobileSheet && !expanded ? "group" : "tabpanel"} aria-label={current.label}>{toolbar}</div>
    </section> : <div id={id} role="tabpanel" aria-label={current.label} className={pptx ? "pptx-command-bar qk-editor-workspace__toolbar" : "qk-editor-workspace__toolbar"}>
      {pptx ? toolbar : <div className="qk-layout-row">{toolbar}</div>}
    </div>)}
  </Frame>;
}
