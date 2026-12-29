import type { QuireKitAttachmentItem } from "@quirekit/ui";
import { attachmentIssue, fileIdentity, fileLimit, policy, pickerAccept } from "./policy";
import { aiChatAttachmentUrl, readAiChatAttachments } from "./read";
import type { AiChatAttachment, AiChatAttachmentRejection } from "./types";
import type { AiChatController } from "../types";


/**
 * @param controller - Authoritative conversation and draft.
 * @param changed - Refresh the view when local progress or a rejection changes.
 * @returns Attachment operations shared across view frameworks.
 */
export function createChatDraftFiles(controller: AiChatController, changed: () => void) {
  const snapshot = controller.getSnapshot;
  const model = () => snapshot().models.find(item => item.id === snapshot().selectedModelId);
  let reading = false, progress = "";
  let refused: { readonly name: string; readonly reason: AiChatAttachmentRejection } | undefined;
  let active: AbortController | undefined;
  /** Discard an obsolete selection without disturbing other drafts. */
  function cancel(): void {
    active?.abort();
    active = undefined;
    reading = false;
    progress = "";
    changed();
  }
  const settings = () => policy(controller.options.attachments);
  /** @param locale - Product language. @returns The visible attachment state and active model constraints. */
  function describe(locale: "zh-CN" | "en") {
    const attachments = snapshot().draftAttachments ?? [];
    const issue = attachmentIssue(attachments, settings(), model()?.id);
    const items = attachments.map<QuireKitAttachmentItem>(attachment => {
      const url = aiChatAttachmentUrl(attachment);
      return { id: attachment.id, name: attachment.name, mediaType: attachment.mediaType, size: attachment.size, source: "local", actions: attachment.kind === "image" ? ["remove"] : ["open", "remove"], ...(url ? { url } : {}) };
    });
    const unavailable = attachments.length > 0 && controller.options.attachments === false;
    const missingSource = attachments.some(item => item.visualOnly && !item.renderPages);
    const blocked = !!issue || unavailable || reading || missingSource ||
      (model()?.capabilities.vision !== true && attachments.some(item => item.visualOnly || (item.kind === "image" && !settings().ocr)));
    const notice = () => {
      const zh = locale === "zh-CN";
      if (reading) return (zh ? "正在读取附件 " : "Reading attachments ") + progress;
      if (unavailable) return zh ? "当前模式不支持附件，请切回原模式或移除附件。" : "Switch back to the previous mode or remove the files.";
      if (missingSource) return zh ? "纯图片文档需要重新添加，请移除旧附件后再选择原文件。" : "Remove the image-only document and attach its original file again.";
      if (blocked && !issue) return zh ? "当前模型不能看图，请换一个能看图的模型，或移除图片。" : "This model cannot read images. Pick a model that can, or remove the images.";
      const rejection = issue ? { name: "", reason: issue } : refused;
      if (rejection === undefined) return undefined;
      const count = fileLimit(settings(), model()?.id);
      const reasons = zh
        ? { unsupported: "当前设置不接受此文件类型", "too-large": "文件或提取内容超过大小限制", "too-many": `一次最多添加 ${count} 个附件`,
          "total-size": "附件合计大小超出限制", duplicate: "此文件已添加", "not-approved": "未授权远程解析", unreadable: "无法读取，请检查文件格式、权限或文字层" }
        : { unsupported: "File type not accepted", "too-large": "File or extracted content too large", "too-many": `Up to ${count} attachments per message`,
          "total-size": "Total size limit exceeded", duplicate: "Already attached", "not-approved": "Remote processing was not approved", unreadable: "Unable to read this file" };
      return (rejection.name ? rejection.name + (zh ? "：" : ": ") : "") + reasons[rejection.reason];
    };
    return { attachments, items, blocked, notice:notice(), reading, accept:pickerAccept(settings()) };
  }
  return {
    describe, cancel,
    async add(files: readonly File[]) {
      if (reading) return;
      const conversation = snapshot().conversationId;
      const task = active = new AbortController();
      reading = true; changed();
      try {
        const result = await readAiChatAttachments(files, 0, controller.options.attachmentRenderer, {
          existing: snapshot().draftAttachments ?? [], options: settings(), model: model()?.id, signal: task.signal,
          cache: snapshot().messages.flatMap(message => message.attachments ?? []),
          progress: (current, total) => { progress = current + "/" + total; changed(); }
        });
        if (task.signal.aborted || conversation !== controller.getSnapshot().conversationId) return;
        refused = result.rejected[0];
        if (result.accepted.length) this.restore(result.accepted);
      } catch {
        if (!task.signal.aborted) refused = { name: files[0]?.name ?? "", reason: "unreadable" };
      } finally { if (active === task) cancel(); }
    },
    restore(files: readonly AiChatAttachment[]) {
      const merged = new Map(controller.getSnapshot().draftAttachments?.map(item => [fileIdentity(item), item]));
      for (const item of files) merged.set(fileIdentity(item), item);
      if (merged.size > fileLimit(settings(), model()?.id)) {
        refused = { name: files[0]?.name ?? "", reason: "too-many" };
        changed();
        return false;
      }
      controller.setDraftAttachments([...merged.values()]);
      return true;
    },
    remove(id: string) { refused = undefined; controller.setDraftAttachments(snapshot().draftAttachments?.filter(item => item.id !== id) ?? []); },
    clear() { refused = undefined; controller.setDraftAttachments([]); }
  };
}
