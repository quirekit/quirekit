import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from "vue";
import type { QuireKitAttachmentItem } from "@quirekit/ui";
import { createChatDraftFiles } from "../../attachments/draft";
import type { AiChatAttachment } from "../../attachments/types";
import type { AiChatController, AiChatSnapshot } from "../../types";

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
 * @param locale - Product language.
 * @returns Draft attachments.
 */
export function useDraftAttachments(controller: AiChatController, snapshot: () => AiChatSnapshot, locale: () => "zh-CN" | "en"): DraftAttachments {
  const revision = ref(0);
  const files = createChatDraftFiles(controller, () => { revision.value++; });
  watch(() => snapshot().conversationId, files.cancel, { flush: "sync" });
  onScopeDispose(files.cancel);
  const view = computed(() => {
    void revision.value;
    void snapshot();
    return files.describe(locale());
  });
  return {
    ...files,
    attachments: computed(() => view.value.attachments),
    items: computed(() => view.value.items),
    reading: computed(() => view.value.reading),
    notice: computed(() => view.value.notice),
    blocked: computed(() => view.value.blocked)
  };
}
