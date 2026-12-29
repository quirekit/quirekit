import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { applyClassicFontFamily, classicFontFieldWidth, classicFontChoiceName, commitClassicFont, classicMountedFontOptions, type ClassicEditorDocumentFontStatus, hiddenClassicFontCatalog, localFontAction,
  observeClassicLocalFonts, resolveClassicEffectiveFontFamily, resolveBuiltinClassicEditorMessage } from "@quirekit/classic-editor/shared";
import { EditorUIFontField, EditorUIFontInput } from "@quirekit/editor-ui-react";
import { FontContext } from "./host";
import type { FontProps } from "./types";

/** @param props - Script, host families and optional toolbar. @returns A searchable font list from the mounted document and local catalog. */
export function MountedFont({editor,locale,target,label,family,disabled,fontFamilies,mountedFamilies,scope}:FontProps) {
  const host = useContext(FontContext);
  const runtime = host?.editor === editor ? host.runtime : undefined;
  const library = runtime?.fontLibrary;
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [statuses,update] = useState<ReadonlyMap<string,ClassicEditorDocumentFontStatus>>(() => new Map());
  const request = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setBusy(false);
    return () => controller.abort();
  },[editor,library,target]);
  const [expanded,setExpanded] = useState(false);
  const [catalog,setCatalog] = useState(hiddenClassicFontCatalog);
  const [localFirst,setLocalFirst] = useState(false);
  const access = useRef<ReturnType<typeof observeClassicLocalFonts> | undefined>(undefined);
  const open = scope?.expanded ?? expanded;
  const setOpen = scope?.setExpanded ?? setExpanded;
  useEffect(() => () => {
    access.current?.dispose();
    access.current = undefined;
  },[editor]);
  useEffect(() => {
    if (!open) {
      setLocalFirst(false);
      return;
    }
    if (editor.isDestroyed) return;
    // The permission action closes and immediately reopens its popup. Keep one
    // observer until unmount so the pending request remains associated with this field.
    access.current ??= observeClassicLocalFonts(editor.view.dom.ownerDocument,setCatalog);
    void access.current.start();
  },[editor,open]);
  const theme = editor.state.doc.attrs.fontTheme;
  const visible = open ? catalog : hiddenClassicFontCatalog;
  const mounted = mountedFamilies ?? (library?.mountedFamilies.length ? library.mountedFamilies : undefined);
  const {value,options,pending} = useMemo(() => classicMountedFontOptions(theme,target,family,
    mounted ?? fontFamilies?.map(family => ({family})) ?? [],locale,visible,localFirst,library,runtime?.status,statuses),
    [theme,target,family,mounted,fontFamilies,locale,visible,localFirst,library,host,runtime,statuses]);
  useEffect(() => {
    if (!open || !runtime || !pending.length) return;
    let active = true;
    // Only the open list needs host diagnostics, and never one render per face.
    void Promise.all(pending.map(async name => [name,await runtime.resolveFamily(name)] as const)).then(rows => {
      if (active) update(old => new Map([...old,...rows]));
    }).catch(reason => { if (active) host?.onError?.(reason); });
    return () => { active = false; };
  },[open,runtime,host,pending]);
  /** @param key - Provider-free choice or explicit permission request. */
  async function onSelect(key: string | undefined): Promise<void> {
    if (disabled || !key || editor.isDestroyed || !editor.isEditable) return;
    if (key === localFontAction) {
      const lease = access.current;
      if (!lease) return;
      void lease.request();
      queueMicrotask(() => {
        if (lease === access.current) { setLocalFirst(true); setOpen(true); }
      });
      return;
    }
    const selected = classicFontChoiceName(key,library);
    const controller = request.current;
    if (!selected || busy || !controller) return;
    setError("");
    try {
      const result = commitClassicFont(library,selected,() => !controller.signal.aborted,() => applyClassicFontFamily(editor,target,selected));
      if (typeof result !== "boolean") setBusy(true);
      if ((typeof result === "boolean" ? result : await result) && scope && !controller.signal.aborted) editor.commands.focus();
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : String(reason));
        host?.onError?.(reason);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const placeholder = family ?? resolveBuiltinClassicEditorMessage(locale,"mixed");
  const props = {label,value,placeholder,options,busy,disabled:disabled || busy,onSelect};
  return <>
    {scope ? <EditorUIFontField kind="family" width={classicFontFieldWidth} scope={scope} {...props} controlClass="qk-classic-editor__font-family-select"
      emptyLabel={resolveBuiltinClassicEditorMessage(locale,"noImportedFonts")} formatState={family ? "single" : "mixed"}
      contentProps={{className:"qk-classic-editor__font-picker-menu",lang:locale}}/>
      : <EditorUIFontInput {...props} open={open} onOpenChange={setOpen}/>}
    {error && <span className="qk-classic-editor__font-library-error" role="alert">{error}</span>}
  </>;
}

/** @param props - Inspector script scope. @returns The effective script family including inherited values. */
export function ScriptFont(props:Omit<FontProps,"scope"|"family">) {
  const current = resolveClassicEffectiveFontFamily(props.editor,props.target,props.locale);
  return <MountedFont {...props} family={current.kind === "single" ? current.value : null}/>;
}
