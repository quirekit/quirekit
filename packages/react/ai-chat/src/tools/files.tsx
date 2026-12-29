import { useEffect, useMemo, useRef, useState } from "react";
import { chatFileRange, chatTools, conversationFiles, manageConversationFile, moveChatFile, renderChatFilePage,
  type AiChatAttachment, type AttachmentCursor, type ConversationFileAction } from "@quirekit/ai-chat/session";
import { QuireButton, QuireDialogContent, QuireEmptyState, QuireSpace, QuireTypography } from "@quirekit/ui-react";
import type { ChatToolProps } from "./types";

/** @param props - The active document and available local file operations. @returns Files sent with messages in this conversation. */
export function Files({state, controller, locale, attach, preview, close, dialog, move}: ChatToolProps) {
  const zh = locale === "zh-CN";
  const files = useMemo(() => conversationFiles(state.messages,controller.options,locale), [controller,state.messages,locale]);
  const [busy, setBusy] = useState(false);
  const [notice, report] = useState("");
  const request = useRef<AbortController>(undefined);
  useEffect(() => () => request.current?.abort(), []);

  /** @param file - Selected file in this conversation. @param action - Explicit action chosen on the file. */
  async function manage(file: AiChatAttachment, action: ConversationFileAction) {
    if (action === "preview") return preview(file.id);
    if (action === "attach") return attach(file);
    if (request.current) return;
    const current = request.current = new AbortController();
    setBusy(true);
    const result = await manageConversationFile(controller,file,action,locale,current.signal);
    if (current.signal.aborted) return;
    request.current = undefined;
    setBusy(false);
    if (result?.close) close();
    else if (result) report(result.notice);
  }

  // Keep the content element mounted while the library becomes a preview. Its
  // existing focus trap and pointer boundary belong to this entire dialog.
  if (typeof dialog !== "string") {
    const cursor = dialog;
    const range = chatFileRange(cursor, locale);
    return <QuireDialogContent title={cursor.file.name} description={range.description} footer={!cursor.picture && <>
      <QuireButton size="sm" variant="text" disabled={!range.hasPrevious} onClick={() => move(moveChatFile(cursor,-1))}>{zh ? "上一段" : "Previous"}</QuireButton>
      <QuireButton size="sm" variant="text" disabled={!range.hasNext} onClick={() => move(moveChatFile(cursor,1))}>{zh ? "下一段" : "Next"}</QuireButton>
      <QuireButton size="sm" onClick={close}>{zh ? "关闭" : "Close"}</QuireButton>
    </>}>
      <FilePreview cursor={cursor} zh={zh} range={range}/>
    </QuireDialogContent>;
  }
  return <QuireDialogContent title={chatTools(locale).library[0].label} width={540} height="auto"
    footer={notice && <QuireTypography role="status" variant="helper">{notice}</QuireTypography>}>
    {!files.length ? <QuireEmptyState size="sm" description={zh ? "这个对话还没有图片或文件，可以在输入框里添加。" : "No images or files yet. Add them from the message box."}/>
      : <div className="qk-ai-chat__library">
        <QuireTypography as="div" variant="helper">{zh ? "移除会停止后续引用，已发送给模型的内容无法撤回。" : "Removal prevents reuse. It cannot recall prior submissions."}</QuireTypography>
        {files.map(entry => <div key={entry.file.id} className="qk-ai-chat__library-group">
          {entry.image && <img alt={entry.file.name} src={entry.image} width={72}/>}
          <div>{entry.description}</div>
          <QuireSpace wrap gap="surfaceCompact">
            {entry.actions.map(action => <QuireButton key={action.id} size="sm" variant={action.id === "insert" ? "soft" : "text"}
              disabled={action.id !== "preview" && action.id !== "attach" && (busy || state.pending)}
              onClick={() => void manage(entry.file,action.id)}>{action.label}</QuireButton>)}
          </QuireSpace>
        </div>)}
      </div>}
  </QuireDialogContent>;
}

/** @param props - Local attachment cursor. @returns One text section or original page at a time. */
function FilePreview({ cursor, zh, range }:{ cursor: AttachmentCursor; zh:boolean; range:ReturnType<typeof chatFileRange> }) {
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => { content.current?.focus({preventScroll:true}); }, []);
  const [image, show] = useState<string>();
  useEffect(() => {
    if (!cursor.picture) return;
    const request = new AbortController();
    void renderChatFilePage(cursor, request.signal).then(url => { if (!request.signal.aborted) show(url ?? ""); });
    return () => request.abort();
  }, [cursor]);
  return <div ref={content} tabIndex={-1}>
    {cursor.picture ? image ? <img src={image} alt={cursor.file.name} className="qk-ai-chat__file-page"/>
      : <span role="status">{image === "" ? zh ? "请重新添加原件后查看此页。" : "Reattach the original to view this page." : zh ? "正在读取…" : "Loading…"}</span>
      : <>
        <QuireSpace justify="between" block>
          <QuireTypography variant="control">{range.section}</QuireTypography>
          <QuireTypography variant="helper">{range.position}</QuireTypography>
        </QuireSpace>
        <div key={range.key} className="qk-ai-chat__file-preview" tabIndex={0}>{range.text}</div>
      </>}
  </div>;
}
