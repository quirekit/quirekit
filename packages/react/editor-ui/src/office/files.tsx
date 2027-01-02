import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { QuireButton, QuireIcon, QuireIconButton, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent, type QuireKitMenuEntry } from "@quirekit/ui-react";
import { editorHostFileItems, embeddedFileMenu, officeFileEntries, editorUIFileLanguage, editorUIFileLocale, type OfficeProduct, type ResolvedEditorEmbedding } from "@quirekit/editor-ui/workspace";
import { EditorConfirmDialog, EditorToolDialog } from "../overlays/dialogs";
import { EditorUIFileMenu } from "../workspace/file";
import { useEditorTask } from "../surface/task";
import type { OfficeFileControls } from "./types";

/** @param props - Product, platform and currently authorized file commands. @returns File menu with localized submenus and host-scoped shortcuts. */
export function OfficeFiles({embedding, root, input, product, files, en, execute, setLanguage, mobileSheet}:{
  embedding: ResolvedEditorEmbedding; root: HTMLElement | null; input: RefObject<HTMLInputElement | null>; product: OfficeProduct; files: OfficeFileControls; en: boolean; mobileSheet: boolean;
  execute: (key:string) => void; setLanguage: (locale:string) => void;
}) {
  const [menu, show] = useState(false);
  const [pending, ask] = useState<File | "new">();
  const { run, busy, error } = useEditorTask(root);
  const locale = en ? "en" : "zh-CN";
  const standard = officeFileEntries(product, en, root?.ownerDocument.defaultView?.navigator.platform ?? "");
  const canOpen = !!(files.open || files.inspect);
  const picking = useRef<string>(standard.open.value);
  const save = files.writable ? standard.save : standard.download;
  const disabled = !!files.busy || busy;
  const complete: readonly QuireKitMenuEntry[] = files.menu ?? [
    ...files.create ? [{...standard.create, disabled}] : [],
    ...canOpen ? [{...standard.open, disabled}] : [],
    ...files.create || canOpen ? [{value:"separator",label:"",kind:"separator" as const}] : [],
    {...save, disabled}, ...files.items ?? [],
    {value:"separator-language", label:"", kind:"separator"},
    editorUIFileLanguage(locale, en ? "Language" : "界面语言", en ? "Simplified Chinese" : "简体中文")
  ];
  // A presentation already builds the host-owned part of its menu.
  const items = embeddedFileMenu(complete, embedding, product === "pptx" ? [] : editorHostFileItems[product]);
  const activeFiles = useRef(files);
  useLayoutEffect(() => { activeFiles.current = files; });
  /** @param pick - Native file picker. Opening is part of this same task so the duplicate-submit guard stays active. */
  function pickSource(pick:NonNullable<OfficeFileControls["pick"]>) {
    void run(async signal => {
      const file = await pick();
      if (!file || signal.aborted) return;
      const current = activeFiles.current;
      if (!current.embedded && (current.modified || current.hasDraft?.())) ask(file);
      else await current.open?.(file,signal);
    });
  }
  /** @param request - Chosen source, confirmed when edits are present. */
  function replace(request: File | "new") {
    ask(undefined);
    void run(signal => request === "new" ? files.create?.(en, signal) : files.open?.(request, signal));
  }
  /** @param request Pending replacement. Read draft state after the system picker closes. */
  function requestReplacement(request:File | "new") {
    if (!files.embedded && (files.modified || files.hasDraft?.())) ask(request);
    else replace(request);
  }
  /** @param key - File format entry. Preserve the original input for hosts exposing just one open command. */
  function choose(key:string) {
    const entry = files.imports?.[key];
    if (!input.current) return;
    if (entry?.pick) return pickSource(entry.pick);
    picking.current = key;
    input.current.accept = entry?.accept ?? files.accept ?? standard.extension;
    input.current.click();
    picking.current = standard.open.value;
  }
  /** @param key - File action or language. */
  function select(key: string) {
    const language = editorUIFileLocale(key);
    show(false);
    if (language) {
      if (language === locale) return;
      setLanguage(language);
      files.onLocaleChange?.(language);
    }
    else if (disabled || items.some(item => item.value === key && item.disabled)) return;
    else if (key === standard.open.value || files.imports?.[key]) choose(key);
    else if (key === "new") requestReplacement("new");
    else execute(key);
  }
  const saveAs = items.find(item => (item.value === "save-as" || item.value === "saveAs" || item.value === "new-template") && !item.disabled)?.value;
  const print = product === "pdf" && items.some(item => item.value === "print" && !item.disabled);
  const command = useRef(select);
  useLayoutEffect(() => { command.current = select; });
  useLayoutEffect(() => {
    const owner = root?.closest(".qk-editor-workspace");
    if (!owner) return;
    /** @param event - Keydown originating inside this editor, never another instance. */
    function keydown(event: Event) {
      const key = event as KeyboardEvent;
      if (key.defaultPrevented || key.isComposing || !(key.ctrlKey || key.metaKey) || key.altKey) return;
      const code = key.key.toLowerCase();
      if (key.shiftKey && (code !== "s" || !saveAs)) return;
      if (code !== "s" && !(code === "p" && print) && !(code === "o" && canOpen && !files.embedded)) return;
      key.preventDefault();
      if (!key.repeat && (code !== "o" || activeFiles.current.beforeMenu?.() !== false)) command.current(code === "o" ? standard.open.value : code === "p" ? "print" : key.shiftKey && saveAs ? saveAs : save.value);
    }
    owner.addEventListener("keydown", keydown);
    return () => owner.removeEventListener("keydown", keydown);
  }, [root, canOpen, !!files.embedded, standard.open.value, save.value, saveAs, print]);
  return <>
    {embedding.fileMenu && !!(items.length || embedding.fileItems) && <EditorUIFileMenu embedding={embedding} iconSize={mobileSheet ? 20 : 16} label={en ? "File" : "文件"} backLabel={en ? "Back to File" : "返回文件菜单"}
      open={menu} onOpenChange={next => { if (!next || files.beforeMenu?.() !== false) show(next); }} items={items} onSelect={select}/>}
    {canOpen && <input hidden ref={input} type="file" accept={files.accept ?? standard.extension} onClick={event => {
      event.currentTarget.dataset.command = picking.current;
      if (!files.pick) return;
      event.preventDefault();
      pickSource(files.pick);
    }} onChange={event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      const command = event.currentTarget.dataset.command ?? standard.open.value;
      if (!file || disabled) return;
      if (files.inspect) files.inspect(file, command);
      else requestReplacement(file);
    }}/>}
    {pending && <EditorConfirmDialog show title={en ? "Unsaved changes" : "有未保存的修改"}
      message={en ? "Discard changes to the current file?" : "要放弃当前文件的修改吗？"}
      destructive cancelLabel={en ? "Cancel" : "取消"} confirmLabel={en ? "Discard" : "放弃修改"}
      onClose={() => ask(undefined)} onConfirm={() => replace(pending)}/>}
    {error && <EditorToolDialog show locale={locale} title={en ? "Unable to open file" : "无法打开文件"}
      onClose={() => void run(() => undefined)}>{error}</EditorToolDialog>}
  </>;
}

/** @param props - Available document actions. @returns Task-specific quick actions, separate from the file menu. */
export function OfficeActions({product, files, labels, en, compact, execute, showDisabled, dark, toggleTheme}:{
  product: OfficeProduct; files: OfficeFileControls; labels: import("../surface/types").OfficeWorkspaceLabels | undefined; en: boolean; compact: boolean;
  execute: (key:string) => void; showDisabled:boolean; dark:boolean; toggleTheme:()=>void;
}) {
  const open = labels?.open ?? (en ? "Open" : "打开");
  const download = labels?.download ?? (product === "pdf" && !compact ? en ? "Download copy" : "下载副本" : en ? "Download" : "下载");
  const save = files.writable ? en ? "Save" : "保存" : download;
  const key = product === "ofd" ? "download" : "save";
  const busy = !!files.busy;
  if (files.embedded && product !== "pptx") return null;
  if (files.quickFiles) return <>{files.quickFiles.map(item => <QuireTooltipRoot key={item.action}>
    <QuireTooltipTrigger asChild>
      <QuireIconButton className="qe-file-action" size="sm" label={item.label} disabled={item.disabled} busy={item.busy}
        data-qe-file-control={item.action === "save" ? "" : undefined} onClick={() => execute(item.action)}>
        <QuireIcon name={item.icon} size={compact ? 20 : 16}/>
      </QuireIconButton>
    </QuireTooltipTrigger>
    <QuireTooltipContent>{item.hint}</QuireTooltipContent>
  </QuireTooltipRoot>)}</>;
  return <>
    {product === "sheet" && !compact && (files.open || files.inspect) && <QuireIconButton size="sm" label={open} variant="ghost" disabled={busy}
      onClick={() => execute("open")}><QuireIcon name="folderOpen"/></QuireIconButton>}
    {product === "ofd" && <QuireIconButton size="sm" variant="ghost" label={labels?.task?.(dark ? "切换浅色" : "切换深色") ??
        (dark ? en ? "Switch to light mode" : "切换浅色" : en ? "Switch to dark mode" : "切换深色")}
      onClick={toggleTheme}><QuireIcon name={dark ? "sun" : "moon"}/></QuireIconButton>}
    {product === "ofd" ? <QuireButton className="download-action" variant="ghost" size="sm"
      aria-label={download} disabled={busy} onClick={() => execute(key)} leading={<QuireIcon name="download"/>}>
      <span className="ofd-download-label">{download}</span>
    </QuireButton> : product === "pdf" ? <>
      {files.open && <QuireButton className="pdf-header-open" size="sm" variant="ghost" disabled={busy} onClick={() => execute("open")}>{open}</QuireButton>}
      <QuireButton size="sm" color="primary" variant="solid" disabled={busy}
        onClick={() => execute(key)}>{save}</QuireButton>
    </> : <>
      {!files.embedded && (product === "pptx" && files.writable
        ? <QuireButton size="sm" variant="ghost" disabled={busy} onClick={() => execute(key)}>{save}</QuireButton>
        : <QuireIconButton {...product === "sheet" && {className:"qe-file-action"}} size="sm" label={save} variant="ghost" disabled={busy} onClick={() => execute(key)}>
        <QuireIcon name={files.writable ? "save" : "download"} {...product==="sheet" && {size:compact ? 20 : 16}}/>
      </QuireIconButton>)}
      {product === "pptx" && <QuireIconButton size="sm" label={labels?.task?.("放映") ?? (en ? "Slide show" : "放映")} color="primary" variant="solid"
        disabled={showDisabled} onClick={() => execute("show")}><QuireIcon name="play"/></QuireIconButton>}
    </>}
  </>;
}
