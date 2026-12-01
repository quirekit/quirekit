import { computed, ref, type ComputedRef, type Ref } from "vue";
import type { QuireKitAttachmentItem } from "@quirekit/ui";
import { aiChatAttachmentUrl, readAiChatAttachments } from "../../attachments/read";
import type { AiChatAttachment, AiChatAttachmentRejection } from "../../attachments/types";
import type { AiChatModelDescriptor } from "../../types";

/** Files the person has added to the draft, and what the composer says about them. */
export interface DraftAttachments {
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
  /** @param id - Attachment to take out of the draft. */
  remove(id: string): void;
  /** Empties the draft's attachments once they have been sent. */
  clear(): void;
}

/**
 * Keeps the draft's attachments and checks them against the selected model.
 * @param model - Selected model.
 * @param locale - Product language.
 * @returns Draft attachments.
 */
export function useDraftAttachments(model: () => AiChatModelDescriptor | undefined, locale: () => "zh-CN" | "en"): DraftAttachments {
  const attachments = ref<readonly AiChatAttachment[]>([]);
  const refused = ref<{ readonly name: string; readonly reason: AiChatAttachmentRejection }>();
  const items = computed(() => attachments.value.map<QuireKitAttachmentItem>(attachment => {
    const url = aiChatAttachmentUrl(attachment);
    return { id: attachment.id, name: attachment.name, mediaType: attachment.mediaType, size: attachment.size, source: "local", actions: ["remove"], ...(url ? { url } : {}) };
  }));
  const blocked = computed(() => model()?.capabilities.vision !== true && attachments.value.some(item => item.kind === "image"));
  const notice = computed(() => {
    const zh = locale() === "zh-CN";
    if (blocked.value) return zh ? "当前模型不能看图，请换一个能看图的模型，或移除图片。" : "This model cannot read images. Pick a model that can, or remove the images.";
    const rejection = refused.value;
    if (rejection === undefined) return undefined;
    const reasons = zh
      ? { unsupported: "暂不能读取这类文件，可以复制文字粘贴进来", "too-large": "文件太大，图片不超过 5 MB，文本不超过 2 MB", "too-many": "一次最多添加 8 个附件", unreadable: "文件读取失败" }
      : { unsupported: "This kind of file cannot be read yet; paste its text instead", "too-large": "The file is too large: images up to 5 MB, text up to 2 MB", "too-many": "Up to 8 attachments per message", unreadable: "The file could not be read" };
    return `${rejection.name}${zh ? "：" : ": "}${reasons[rejection.reason]}`;
  });
  return {
    attachments, items, notice, blocked,
    async add(files) {
      const result = await readAiChatAttachments(files, attachments.value.length);
      refused.value = result.rejected[0];
      if (result.accepted.length) attachments.value = [...attachments.value, ...result.accepted];
    },
    remove(id) { attachments.value = attachments.value.filter(item => item.id !== id); refused.value = undefined; },
    clear() { attachments.value = []; refused.value = undefined; }
  };
}
