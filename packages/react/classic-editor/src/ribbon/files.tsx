import { classicParameterLinkNotice, classicBrand, classicEmbeddedFileMenu, classicFileKey, classicFileMenu, classicOpenPasswordMenu, classicPropertiesMenu, builtinClassicEditorMenuContributions as builtin,
  resolveClassicEditorText, resolveBuiltinClassicEditorMessage as message, readClassicJson, readClassicPackage } from "@quirekit/classic-editor/shared";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EditorUIDocumentTitle, EditorUIFileMenu, EditorUIHostSlot, EditorWorkspaceDialog, resolveEditorEmbedding, useMenuTaskReady } from "@quirekit/editor-ui-react";
import { QuireToaster, createQuireKitToaster } from "@quirekit/ui-react";
import { ProductSwitches } from "./switches";
import { classicFileTarget, fileActions, SaveAs, saveFile, writeWord, useFileShortcuts } from "./persistence";
import { explainEncryptedOpen, PasswordSettings, useOpenPassword } from "./password";
import type { ClassicOpenPassword, ClassicStorageProps } from "../types";
import type { RibbonProps } from "./types";

/** @param props - File service and input ownership. @returns Product identity and its per-document file commands. */
export function Files(props: RibbonProps & {
  history: ReactNode; children: ReactNode; narrow: boolean; name: string; rename: (name: string) => void; report: (message: string) => void;
  properties?: (() => void) | undefined;
}) {
  const {editor, pagination, media, en, options, name, rename, report, narrow, properties, children} = props;
  const input = useRef<HTMLInputElement>(null);
  const opening = useRef<AbortController | null>(null);
  useEffect(() => () => opening.current?.abort(), [editor]);
  // Leave the compact editing bar and its safe area available while the notice is open.
  const toast = useMemo(() => createQuireKitToaster(narrow ? {
    placement: "top", offsets: { top: "4rem", left: "1rem", right: "1rem", bottom: "1rem" }
  } : { placement: "bottom" }), [narrow]);
  const [panel, show] = useState<"templates" | "saveAs">();
  const ready = useMenuTaskReady(!!panel);
  const [busy, setBusy] = useState(false);
  const [requestPassword, passwordDialog] = useOpenPassword(en ? "en" : "zh-CN");
  const [protection, editPassword] = useState<ClassicOpenPassword>();
  const load = options.preset?.loadFiles;
  const locale = en ? "en" : "zh-CN";
  const target = classicFileTarget(editor, media, pagination);
  const docx = !!(load || options.docx?.loadRuntime);
  const legacy = !!options.createLegacyDocWorker;
  const extensions = options.preset?.fileExtensions?.(legacy) ?? (docx ? [".docx"] : []);
  const disabled = busy || !!options.readOnly;
  const services = [...builtin, ...options.preset?.fileMenu?.(legacy) ?? [], ...options.fileExports?.map(exp => exp.item) ?? []]
    .sort((a,b) => (a.order ?? 0) - (b.order ?? 0));
  const Storage = options.storage?.Surface;
  const [request, invoke] = useState<ClassicStorageProps["request"]>();
  const [status, setStatus] = useState("");
  /** Only a successful local replacement detaches the old file and its version. */
  function detach() {
    invoke(undefined);
    setStatus("");
  }
  const actions = fileActions(props, busy, disabled, docx && !options.preset?.fileMenu);
  if (load) {
    const { label, order, icon } = classicOpenPasswordMenu;
    actions.push({ order, entry: { value: "openPassword", label: message(locale, label), icon, disabled: busy } });
  }
  if (properties && !narrow) {
    const { label, order, icon } = classicPropertiesMenu;
    actions.push({ order, entry: { value: "properties", label: message(locale, label), icon } });
  }
  const embedding = resolveEditorEmbedding(options.embedded);
  const items = classicEmbeddedFileMenu(classicFileMenu(services, actions, value => resolveClassicEditorText(value,locale),
    service => service.operation === "import" ? disabled : busy), embedding);
  const accept = [".json", ".qdoc", ...extensions].join(",");
  /** @param action - File operation, reporting failures only to its original session. */
  async function run(action: () => Promise<void>) {
    if (busy || editor.isDestroyed) return;
    setBusy(true);
    report("");
    try { await action(); }
    catch (reason) {
      if (editor.isDestroyed) return;
      report(reason instanceof Error ? reason.message : String(reason));
      options.onError?.(reason);
    } finally { if (!editor.isDestroyed) setBusy(false); }
  }
  /** @param file - Local file chosen by the user. */
  async function open(file: File) {
    const source = editor.state.doc;
    const changed = () => new Error(en ? "Document changed. Open the file again." : "文档已更改，请重新打开文件。");
    const ownerDocument = input.current!.ownerDocument;
    /** @param write - Synchronous replacement prepared by the selected service. */
    function commit(write: () => boolean) {
      if (editor.isDestroyed || !editor.isEditable || editor.state.doc !== source || !write()) throw changed();
      toast.remove("parameter-links");
    }
    if (/\.qdoc$/iu.test(file.name)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await readClassicPackage({...target,commit},bytes);
      rename(file.name.replace(/\.qdoc$/iu, ""));
      return;
    }
    if (load && extensions.some(suffix => file.name.toLowerCase().endsWith(suffix))) {
      const controller = new AbortController();
      opening.current = controller;
      try {
        const [codec, bytes] = await Promise.all([load(options.createLegacyDocWorker), file.arrayBuffer()]);
        if (controller.signal.aborted) return;
        const result = await codec.read({...target,ownerDocument,signal:controller.signal,requestPassword,commit(write) {
          if (controller.signal.aborted) throw changed();
          commit(write);
        }},new Uint8Array(bytes),file.name);
        if (controller.signal.aborted || editor.isDestroyed) return;
        rename(file.name.replace(/\.[^.]+$/u, ""));
        if (result) {
          const notice = classicParameterLinkNotice(result.diagnostics, (key, values) => message(locale, key, values));
          if (notice) toast.create({ id: "parameter-links", type: "warning", ...notice, closable: true, duration: Infinity });
          options.onImportReport?.(result);
        }
      } catch (error) {
        if (controller.signal.aborted || error instanceof DOMException && error.name === "AbortError") return;
        throw explainEncryptedOpen(error, locale);
      } finally { if (opening.current === controller) opening.current = null; }
      return;
    }
    if (/\.docx$/iu.test(file.name) && docx) {
      const { document } = await editor.docx.parse(new Uint8Array(await file.arrayBuffer()));
      commit(() => editor.commands.replaceDocument(document, {errorOnInvalidContent:true}));
    } else {
      await readClassicJson({ ...target, commit, locale }, await file.text());
    }
    rename(file.name.replace(/\.(json|docx)$/iu, ""));
  }
  /** @param value - Menu entry or accelerator. @param filename - Optional local copy name. */
  function select(value: string, filename = name): void {
    if (busy || editor.isDestroyed) return;
    if (Storage && (value === "open" || value === "save" || value === "saveAs")) {
      if (value !== "open" || !disabled) invoke({action:value});
      return;
    }
    const service = services.find(item => classicFileKey(item) === value);
    if (value === "open" || service?.operation === "import") {
      const node = input.current;
      if (!node || disabled) return;
      const format = service?.service;
      node.accept = format === "html" ? extensions.filter(item => [".htm",".html",".mht",".mhtml"].includes(item)).join(",")
        : service?.suffix?.replaceAll(" / ",",") ?? accept;
      node.click();
      node.accept = accept;
      return;
    }
    if (value === "templates" || value === "saveAs") { show(value); return; }
    if (value === "properties") { properties?.(); return; }
    if (value === "openPassword") { void run(async () => editPassword((await load!()).openPassword)); return; }
    const context = {...target, locale, ownerDocument:input.current!.ownerDocument, name:filename} as const;
    void run(async () => {
      if (value === "print") await options.onPrint?.(context);
      else await saveFile(context, options, service?.service ?? value);
    });
  }
  useFileShortcuts(input, select, !!options.onPrint, embedding.embedded);
  return <>
    <div className="qk-classic-editor__task-left">
      <nav className="qk-classic-editor__menu-bar qk-control-group" aria-label={message(locale,"documentMenus")}>
        {embedding.fileMenu && !!(items.length || embedding.fileItems) && <EditorUIFileMenu embedding={embedding} label={message(locale,"fileMenu")} backLabel={message(locale,"fileMenuBack")} items={items} onSelect={select}/>}
      </nav>
      <input ref={input} type="file" hidden accept={accept} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file && !disabled) void run(async () => { await open(file); detach(); });
      }}/>
      {!embedding.embedded && <div className="qk-classic-editor__document-identity">
        <span className="qk-classic-editor__brand-mark" aria-hidden="true">
          <svg viewBox={classicBrand.viewBox} focusable="false">
            <path d={classicBrand.text} fill="none" stroke="currentColor" strokeWidth=".65" strokeLinecap="round"/>
            <path d={classicBrand.outline} fill="none" stroke="currentColor" strokeWidth="1.4"/>
            <path d={classicBrand.nib} fill="currentColor"/>
          </svg>
        </span>
        <span className="qk-classic-editor__product-name">QuireKit</span>
        <span className="qk-classic-editor__identity-separator"/>
        <div className="qk-classic-editor__document-title"><EditorUIDocumentTitle label={message(locale,"documentName")}
          filename={name} readOnly={disabled} onRename={rename}/>
          {Storage && status && <span className="qk-classic-editor__document-status" role="status" title={status}>{status}</span>}
        </div>
      </div>}
      {embedding.start && <EditorUIHostSlot mount={embedding.start}/>}
      {narrow && <>{props.history}<div className="qk-layout-row" ref={props.setActions}/></>}
      {narrow && embedding.end && <EditorUIHostSlot mount={embedding.end}/>}
    </div>
    {children}
    {!narrow && <div className="qk-classic-editor__task-right">{!embedding.embedded && <ProductSwitches {...props}/>}
      {embedding.end && <EditorUIHostSlot mount={embedding.end}/>}</div>}
    <QuireToaster toaster={toast}/>
    {passwordDialog}
    {protection && <PasswordSettings editor={editor} password={protection} locale={locale} close={() => editPassword(undefined)}
      done={title => toast.create({type:"success", title})}/>}
    {Storage && request && <Suspense fallback={null}>
      <Storage {...target} name={name} locale={locale} ownerDocument={editor.view.dom.ownerDocument} request={request}
        onStatus={setStatus} rename={rename} replace={open}
        read={() => writeWord({...target, name, locale, ownerDocument:editor.view.dom.ownerDocument}, options)}/>
    </Suspense>}
    {ready && panel === "saveAs" && <SaveAs name={name} en={en} close={() => show(undefined)}
      save={filename => { show(undefined); select("save",filename); }}/>}
    {ready && panel === "templates" && <EditorWorkspaceDialog show size="max" title={en ? "New from template" : "从模板新建"}
      onClose={() => show(undefined)}>
      {options.renderTemplates?.(instance => {
        if (!disabled && !editor.isDestroyed && editor.isEditable &&
          editor.commands.replaceDocument(instance.document, {errorOnInvalidContent:true})) {
          toast.remove("parameter-links");
          detach();
          rename(instance.name);
          show(undefined);
        }
      })}
    </EditorWorkspaceDialog>}
  </>;
}
