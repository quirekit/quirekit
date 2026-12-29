import { aiChatAttachmentUrl } from "../read";
import type { AiChatAttachment } from "../types";
import type { AiChatController, AiChatLocale, AiChatMessage, AiChatWorkspaceOptions } from "../../types";
import type { ConversationFileAction } from "./types";

/**
 * @param messages - Sent and received files from this conversation only.
 * @param options - Available editor and persistence capabilities.
 * @param locale - Product language.
 * @returns Latest version of each attachment with only applicable commands.
 */
export function conversationFiles(messages: readonly AiChatMessage[], options: AiChatWorkspaceOptions, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const files = new Map(messages.flatMap(message => message.attachments ?? []).map(file => [file.id, file]));
  return [...files.values()].reverse().map(file => {
    const actions: {id: ConversationFileAction; label: string}[] = [];
    if (file.kind !== "image") actions.push({id:"preview",label: zh ? "查看" : "Preview"});
    if (options.attachments !== false) actions.push({id:"attach",label: zh ? "引用" : "Attach"});
    if (options.insertAttachment && file.kind === "image") actions.push({id:"insert", label:zh ? "插入原图" : "Insert original"});
    if (file.original && options.conversations) actions.push(file.retained
      ? {id:"forget", label:zh ? "取消保留原件" : "Stop keeping original"}
      : {id:"retain", label:zh ? "本地保留原件" : "Keep original locally"});
    if (file.original) actions.push({id:"reparse", label: zh ? "重新解析" : "Reparse"});
    actions.push({id:"remove", label: zh ? "移除" : "Remove"});
    const parts = file.parts?.length;
    return { file, actions, image:file.kind === "image" ? aiChatAttachmentUrl(file) : undefined,
      description:file.name + " · " + Math.ceil(file.size / 1024) + " KB" + (parts ? " · " + parts + (zh ? " 个部分" : " parts") : "") };
  });
}

/**
 * @param controller - Current session owner.
 * @param file - Attachment from the open conversation.
 * @param action - Explicit file-management action.
 * @param locale - Product language.
 * @param signal - Dialog lifetime.
 * @returns Result only while the same document and dialog remain active.
 */
export async function manageConversationFile(controller: AiChatController, file: AiChatAttachment,
  action: Exclude<ConversationFileAction, "attach" | "preview">, locale: AiChatLocale, signal: AbortSignal) {
  const owner = controller.getSnapshot();
  if (signal.aborted || owner.pending || !owner.messages.some(message => message.attachments?.includes(file))) return;
  let ok = false;
  try {
    ok = !!await (action === "insert" ? controller.options.insertAttachment?.(file) : controller.manageFile?.(file, action, signal));
  } catch { /* Keep the original entry available when parsing or persistence fails. */ }
  if (signal.aborted || owner.conversationId !== controller.getSnapshot().conversationId) return;
  const zh = locale === "zh-CN";
  return { close:ok && action === "insert", notice:ok ? zh ? "已完成" : "Done"
    : zh ? "操作未完成，请检查文件或存储空间" : "Could not complete. Check the file and storage." };
}
