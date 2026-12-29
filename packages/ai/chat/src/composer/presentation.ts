import type { AiChatLocale, AiChatSnapshot, AiChatWorkspaceOptions } from "../types";
import { chatHeaderActions } from "../session/choices/tools";
import { composerHint, composerPlaceholder } from "./hint";

/**
 * @param options - Host features and connection.
 * @param snapshot - Current conversation, including its draft.
 * @param locale - Host language.
 * @param phone - Whether the composer is in the phone layout.
 * @param prominent - Whether to use the start-page input.
 * @returns The same input state, labels and available actions for both adapters.
 */
export function chatComposerView(options: AiChatWorkspaceOptions, snapshot: AiChatSnapshot, locale: AiChatLocale, phone = false, prominent = false) {
  const zh = locale === "zh-CN";
  const { disconnected } = chatHeaderActions(options);
  // Switching conversations can also be pending. Only a real answer or compaction accepts follow-ups.
  const generating = snapshot.pending && !!snapshot.messages.at(-1)?.pending || !!snapshot.compacting;
  const steer = options.responder.steer !== undefined && !snapshot.compacting;
  const queue = !disconnected && (generating || snapshot.queued.length > 0);
  const content = !!snapshot.draft.trim() || !!snapshot.draftAttachments?.length;
  return {
    disconnected, generating, queue, content, steer, attach: options.attachments !== false,
    hint: composerHint(options, snapshot, { phone, generating, steer, disconnected, queue }, locale),
    placeholder: composerPlaceholder(options, prominent, locale),
    rows: prominent ? 3 : options.composerRows ?? (options.composerPlaceholder ? 2 : 1),
    steerLabel: zh ? "插话" : "Steer",
    steerTitle: zh ? "插进正在进行的这一轮，模型下一步前会读到" : "Add to the running request; the model reads it before its next step",
    queueLabel: zh ? "排队发送" : "Queue message",
    failure: zh ? "无法记录当前文档位置。请重新选择后排队发送。" : "Unable to capture the document target. Select it again and retry.",
    attachLabel: zh ? "添加图片与文件" : "Add images and files",
    pickLabel: zh ? "选择图片与文件" : "Choose images and files",
  };
}

/** @param count - Requests awaiting execution. @param paused - Whether sending needs an explicit restart. @param locale - Host language. @returns Localized queue text. */
export function chatQueueLabels(count: number, paused: boolean, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  return {
    label: zh ? "待发送请求" : "Queued requests",
    status: zh ? (paused ? "已暂停" : "待发送") + " · " + count + " 条" : (paused ? "Paused" : "Queued") + " · " + count,
    icon: paused ? "pause" as const : "layers" as const,
    resume: zh ? "继续发送" : "Resume queue",
    edit: zh ? "取回到草稿：" : "Return to draft: ",
    remove: zh ? "移除待发送请求：" : "Remove queued request: ",
  };
}

/**
 * @param event - Key after the active field, menu or dialog has had the chance to consume it.
 * @param phone - Whether the workspace is an open modal phone screen.
 * @param disconnected - No model can be selected.
 * @returns The action owned by the workspace. Only the composer can stop a running turn.
 */
export function chatWorkspaceShortcut(event: KeyboardEvent, phone: boolean, disconnected: boolean) {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat) return;
  if (event.key === "Escape" && phone) return "close";
  if (event.key === "/" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && !disconnected) return "cycle";
}
