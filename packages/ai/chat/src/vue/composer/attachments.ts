import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from "vue";
import type { QuireKitAttachmentItem } from "@quirekit/ui";
import { attachmentIssue, fileIdentity, fileLimit, policy } from "../../attachments/policy";
import { aiChatAttachmentUrl, readAiChatAttachments } from "../../attachments/read";
import type { AiChatAttachment, AiChatAttachmentRejection } from "../../attachments/types";
import type { AiChatController, AiChatModelDescriptor, AiChatSnapshot } from "../../types";

/** Files the person has added to the draft, and what the composer says about them. */
export interface DraftAttachments {
  /** Local file extraction is still running. */
  readonly reading: Ref<boolean>;
  /** Stop local extraction without changing the draft. */
  cancel(): void;
  /** Attachments waiting to be sent. */
  readonly attachments: Ref<readonly AiChatAttachment[]>;
  /** Attachment cards of the draft. */
  readonly items: ComputedRef<readonly QuireKitAttachmentItem[]>;
  /** Why the draft cannot be sent with the selected model, or why a file was refused. */
  readonly notice: ComputedRef<string | undefined>;
  /** Whether the draft holds an image the selected model cannot see. */
  readonly blocked: ComputedRef<boolean>;
  /** @param files - Picked, pasted or dropped files. @returns Completion of reading them. */
  add(files: readonly File[]): Promise<void>;
  /** @param files - Returned attachments. @returns Whether all fit alongside the existing draft. */
  restore(files: readonly AiChatAttachment[]): boolean;
  /** @param id - Attachment to take out of the draft. */
  remove(id: string): void;
  /** Empties the draft's attachments once they have been sent. */
  clear(): void;
}

/**
 * Keeps the draft's attachments and checks them against the selected model.
 * @param controller - Owner of the draft across remounts.
 * @param snapshot - Current reactive view of that draft.
 * @param model - Selected model.
 * @param locale - Product language.
 * @returns Draft attachments.
 */
export function useDraftAttachments(controller: AiChatController, snapshot: () => AiChatSnapshot, model: () => AiChatModelDescriptor | undefined, locale: () => "zh-CN" | "en"): DraftAttachments {
  const attachments = computed({
    get: () => snapshot().draftAttachments ?? [],
    set: (files: readonly AiChatAttachment[]) => controller.setDraftAttachments(files)
  });
  const reading = ref(false);
  const progress = ref("");
  let active: AbortController | undefined;
  /** Discard an obsolete selection without disturbing other drafts. */
  function cancel(): void {
    active?.abort();
    active = undefined;
    reading.value = false;
  }
  watch(() => snapshot().conversationId, cancel, { flush: "sync" });
  onScopeDispose(cancel);
  const settings = () => policy(controller.options.attachments);
  const issue = computed(() => attachmentIssue(attachments.value, settings(), model()?.id));
  const refused = ref<{ readonly name: string; readonly reason: AiChatAttachmentRejection }>();
  const items = computed(() => attachments.value.map<QuireKitAttachmentItem>(attachment => {
    const url = aiChatAttachmentUrl(attachment);
    return { id: attachment.id, name: attachment.name, mediaType: attachment.mediaType, size: attachment.size, source: "local", actions: attachment.kind === "image" ? ["remove"] : ["open", "remove"], ...(url ? { url } : {}) };
  }));
  const unavailable = computed(() => attachments.value.length > 0 && controller.options.attachments === false);
  const missingSource = computed(() => attachments.value.some(item => item.visualOnly && !item.renderPages));
  const blocked = computed(() => !!issue.value || unavailable.value || reading.value || missingSource.value ||
    (model()?.capabilities.vision !== true && attachments.value.some(item => item.visualOnly || (item.kind === "image" && !settings().ocr))));
  const notice = computed(() => {
    const zh = locale() === "zh-CN";
    if (reading.value) return (zh ? "正在读取附件 " : "Reading attachments ") + progress.value;
    if (unavailable.value) return zh ? "当前模式不支持附件，请切回原模式或移除附件。" : "Switch back to the previous mode or remove the files.";
    if (missingSource.value) return zh ? "纯图片文档需要重新添加，请移除旧附件后再选择原文件。" : "Remove the image-only document and attach its original file again.";
    if (blocked.value && !issue.value) return zh ? "当前模型不能看图，请换一个能看图的模型，或移除图片。" : "This model cannot read images. Pick a model that can, or remove the images.";
    const rejection = issue.value ? { name: "", reason: issue.value } : refused.value;
    if (rejection === undefined) return undefined;
    const count = fileLimit(settings(), model()?.id);
    const reasons = zh
      ? { unsupported: "当前设置不接受此文件类型", "too-large": "文件或提取内容超过大小限制", "too-many": `一次最多添加 ${count} 个附件`,
        "total-size": "附件合计大小超出限制", duplicate: "此文件已添加", "not-approved": "未授权远程解析", unreadable: "无法读取，请检查文件格式、权限或文字层" }
      : { unsupported: "File type not accepted", "too-large": "File or extracted content too large", "too-many": `Up to ${count} attachments per message`,
        "total-size": "Total size limit exceeded", duplicate: "Already attached", "not-approved": "Remote processing was not approved", unreadable: "Unable to read this file" };
    return (rejection.name ? rejection.name + (zh ? "：" : ": ") : "") + reasons[rejection.reason];
  });
  return {
    attachments, items, notice, blocked, reading, cancel,
    async add(files) {
      if (reading.value) return;
      const conversation = snapshot().conversationId;
      const task = active = new AbortController();
      reading.value = true;
      try {
        const result = await readAiChatAttachments(files, 0, controller.options.attachmentRenderer, {
          existing: attachments.value, options: settings(), model: model()?.id, signal: task.signal,
          cache: snapshot().messages.flatMap(message => message.attachments ?? []),
          progress: (current, total) => { progress.value = current + "/" + total; }
        });
        if (conversation !== controller.getSnapshot().conversationId) return;
        refused.value = result.rejected[0];
        if (result.accepted.length) this.restore(result.accepted);
      } catch {
        if (!task.signal.aborted) refused.value = { name: files[0]?.name ?? "", reason: "unreadable" };
      } finally { if (active === task) cancel(); }
    },
    restore(files) {
      const merged = new Map(controller.getSnapshot().draftAttachments?.map(item => [fileIdentity(item), item]));
      for (const item of files) merged.set(fileIdentity(item), item);
      if (merged.size > fileLimit(settings(), model()?.id)) {
        refused.value = { name: files[0]?.name ?? "", reason: "too-many" };
        return false;
      }
      attachments.value = [...merged.values()];
      return true;
    },
    remove(id) { attachments.value = attachments.value.filter(item => item.id !== id); refused.value = undefined; },
    clear() { attachments.value = []; refused.value = undefined; }
  };
}
