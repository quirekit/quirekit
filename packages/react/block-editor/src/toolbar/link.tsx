import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@quirekit/core-react";
import { applyBlockLink, blockLinkRows, blockLinkTools, measureBlockLink, observeBlockLinkTarget, removeBlockLink, runBlockLinkTool,
  type BlockLinkTarget } from "@quirekit/block-editor/controls";
import { EditorToolDialog, EditorUIAnchoredOverlay } from "@quirekit/editor-ui-react";
import { QuireButton, QuireCard, QuireField, QuireInput, QuireToolbar, useClipboardAction,
  useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockToolbarTools, BlockToolTask, BlockToolFrame } from "./types";

/** @param props - Exact canonical occurrence, shared gestures and optional document portal. @returns Link card, inline edit form or phone sheet. */
export function BlockLink({editor, task, tools, frame}: {
  editor: Editor; task: Extract<BlockToolTask, {type:"link"}>; tools: BlockToolbarTools; frame?: BlockToolFrame;
}) {
  const {target, editing} = task;
  const {close} = tools;
  const root = frame?.root ?? editor.mountedView?.dom;
  const [surface,setSurface] = useState<HTMLDivElement | null>(null);
  const [feedback,setFeedback] = useState("");
  const {copy, copying} = useClipboardAction(() => target);
  const locale = useQuireKitLocale();
  const t = useBlockCopy();
  const title = t(target.range ? "编辑链接" : "插入链接");
  const narrow = useQuireNarrowLayout(root?.ownerDocument.documentElement ?? null, 560);
  const modal = !frame || narrow;
  const measure = useCallback(() => measureBlockLink(editor,target), [editor,target]);
  const anchor = useMemo(() => modal ? null : measure(), [measure,modal]);
  useLayoutEffect(() => { setFeedback(""); }, [target,editing]);
  useLayoutEffect(() => {
    if (root) return observeBlockLinkTarget(editor,root,target,modal ? undefined : () => surface,focus => close(!!focus));
  },[editor,root,surface,target,modal,close]);

  /** Remove only the captured occurrence and return control to the canonical document. */
  function remove() {
    if (removeBlockLink(editor,target)) close();
    else setFeedback("链接已发生变化，请重新选择");
  }
  /** @param action - Stable shared link toolbar intent. */
  function execute(action: string) {
    if (!root) return;
    const ownerDocument = root.ownerDocument;
    switch (runBlockLinkTool(editor,target,ownerDocument,action)) {
      case "refresh": tools.openLink(false); break;
      case "focus": close(); break;
      case "dismiss": close(false); break;
      case "error": setFeedback("无法打开链接，请复制地址后重试"); break;
      case "edit": tools.setTask({...task,editing:true}); break;
      case "copy": void copy({
        ownerDocument, readValue:() => target.range?.href ?? "", timeout:2000,
        onSuccess:() => setFeedback("链接已复制"), onError:() => setFeedback("复制失败，请重试")
      }); break;
      case "remove": remove(); break;
    }
  }
  const form = editing && <LinkForm {...{target,remove,close}} error={t(feedback)} apply={(href,text) => {
    if (applyBlockLink(editor,target,href,text)) close();
    else setFeedback("请输入有效的链接地址和单行文本");
  }}/>;
  const label = t("链接快捷操作");
  const items = editing ? [] : blockLinkTools(editor,target,locale,copying,surface);
  const message = feedback && <p className="qk-block-link-context__feedback" role="status">{t(feedback)}</p>;
  if (modal) return <EditorToolDialog show locale={locale} title={editing ? title : label} maskClosable={!editing} onClose={close}>
    {editing ? form : <div ref={setSurface} data-block-link-context="" className="qk-block-link-context">
      <QuireToolbar rows={blockLinkRows(items,locale)} label={label} className="qk-block-link-context__toolbar"
        align="center" variant="plain" mode="mobile" overflow="visible" popupPresentation="bottom" preserveFocus onExecute={event => execute(event.value)}/>
      {message}
    </div>}
  </EditorToolDialog>;
  return <EditorUIAnchoredOverlay show anchor={anchor} resolveAnchor={measure} placement="bottom" label={editing ? title : label}
    documentHost={frame.documentHost} viewport={frame.viewport} onOpenChange={open => { if (!open) close(); }}>
    <div ref={setSurface} data-block-link-context="" className="qk-block-link-context">
      <div>
        {editing ? <QuireCard className="qk-block-link-context__surface" variant="raised" density="compact" role="dialog" aria-label={title}>
          {form}
        </QuireCard> : <div>
          <QuireToolbar label={label} items={items} className="qk-block-link-context__toolbar"
            variant="elevated" align="start" overflow="visible"
            preserveFocus onExecute={event => execute(event.value)}/>
          {message}
        </div>}
      </div>
    </div>
  </EditorUIAnchoredOverlay>;
}

/** @param props - Local draft and source-validated actions. @returns Editing form retaining rich structure when needed. */
function LinkForm({target,error,apply,remove,close}: {
  target: BlockLinkTarget; error: string; apply: (href:string,text:string) => void; remove: () => void; close: () => void;
}) {
  const t = useBlockCopy();
  const source = useRef<HTMLFormElement>(null);
  const composing = useRef(false);
  const [href, setHref] = useState(target.range?.href ?? "");
  const [text, setText] = useState(target.text);
  useLayoutEffect(() => {
    source.current?.querySelector<HTMLInputElement>('input[name="href"]')?.focus({preventScroll:true});
  },[]);
  return <form ref={source} className="qk-block-link-form" noValidate
    onSubmit={event => { event.preventDefault(); if (!composing.current) apply(href,text); }}
    onKeyDownCapture={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }}
    onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }}>
    <QuireField label={t("文本")} width="100%" readOnly={!target.textEditable}
      {...!target.textEditable && {description:t("保留所选内容的结构，仅修改链接地址。")}}>
      {({controlProps}) => <QuireInput {...controlProps} value={text} onValueChange={setText} name="text" width="100%"
        placeholder={t("留空时使用链接地址")} clearable/>}
    </QuireField>
    <QuireField label={t("链接地址")} width="100%" invalid={!!error} errorText={error}>
      {({controlProps}) => <QuireInput {...controlProps} name="href" value={href} onValueChange={setHref} width="100%"
        placeholder="https://example.com" autoComplete="off" clearable/>}
    </QuireField>
    <div className="qk-block-link-form__actions">
      {target.range && <QuireButton variant="ghost" className="qk-block-link-form__remove" onClick={remove}>{t("取消链接")}</QuireButton>}
      <QuireButton variant="ghost" onClick={() => close()}>{t("取消")}</QuireButton>
      <QuireButton type="submit" variant="solid" color="primary" disabled={!href.trim()}>{t("确认")}</QuireButton>
    </div>
  </form>;
}
