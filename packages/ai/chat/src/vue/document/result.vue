<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuireDialogRoot, QuireDialogContent, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import DocumentComparison from "./comparison.vue";
import type { AiChatComparison, AiChatDesignChoice, AiChatOutcome } from "../../document/types";

const props = defineProps<{
  /** Live document result for this answer. */
  readonly result: AiChatOutcome;
  /** Shared document commands. */
  readonly controller: AiChatController;
  /** Current operation and queue state. */
  readonly snapshot: AiChatSnapshot;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Append an editable follow-up. */
  draft: [prompt: string];
  /** The host revealed a change in the document. */
  located: [];
}>();
const comparison = ref<AiChatComparison>();
const index = ref(0);
const zh = computed(() => props.locale === "zh-CN");
const confirming = ref(false), working = ref(false), chosen = ref(""), notice = ref("");
const blocked = computed(() => props.snapshot.pending || !!props.snapshot.queued.length || working.value);
const joint = computed(() => props.result.canResume && !props.snapshot.draftAttachments?.length);
const designs = computed(() => {
  try { return props.result.designs?.() ?? []; } catch { return []; }
});
/** @param choice - Native design to apply before drafting the next request. */
function choose(choice: AiChatDesignChoice): void {
  if (blocked.value || chosen.value) return;
  if (!choice.choose()) { stale(); return; }
  chosen.value = choice.label;
  notice.value = "";
  emit("draft", choice.prompt);
}
/** Report a stale location or revision. */
function stale(): void {
  notice.value = zh.value ? "文档已变化或当前不可用，请核对最新内容。" : "The document changed or is unavailable. Check the current version.";
}
/** @param offset - Index of the comparison to materialize. */
async function compare(offset = 0): Promise<void> {
  if (blocked.value) return;
  working.value = true;
  notice.value = "";
  try {
    comparison.value = await props.result.compare?.(offset);
    index.value = offset;
    if (!comparison.value) stale();
  } catch { notice.value = zh.value ? "无法生成预览，请在文档中查看。" : "Preview unavailable. Check the document."; }
  finally { working.value = false; }
}
/** Run the native delivery action identified by the button. */
async function download(): Promise<void> {
  working.value = true;
  notice.value = "";
  try { await props.result.download?.(); } catch { notice.value = zh.value ? "导出失败，请重试。" : "Export failed. Try again."; }
  finally { working.value = false; }
}
/** @param resume - Also branch the conversation before this edit. */
async function restore(resume: boolean): Promise<void> {
  if (blocked.value) return;
  confirming.value = false;
  working.value = true;
  try {
    if (!await props.controller.restoreCheckpoint?.(props.result.messageId, resume)) {
      notice.value = zh.value ? "无法恢复，请检查文档版本和对话记录。当前修改已保留。" : "Check the document version and conversation history. Your edits were kept.";
    }
  } finally { working.value = false; }
}
</script>

<template>
  <section class="qk-ai-chat__result" data-ai-document-result>
    <QuireTypography variant="control">{{ result.title }}</QuireTypography>
    <QuireTypography v-if="result.detail" variant="helper">{{ result.detail }}</QuireTypography>
    <template v-if="designs.length && !chosen">
      <article v-for="(choice, i) in designs" :key="i" class="qk-ai-chat__design" data-ai-design>
        <div class="qk-ai-chat__samples" tabindex="0">
          <img v-for="(sample, j) in choice.samples" :key="j" :src="sample" :alt="choice.label + ' · ' + (j + 1)" loading="lazy" />
        </div>
        <QuireSpace justify="between" block>
          <QuireTypography variant="control">{{ choice.label }}</QuireTypography>
          <QuireButton :disabled="blocked" size="xs" variant="soft" color="primary" @click="choose(choice)">{{ zh ? "采用并起草" : "Apply and draft" }}</QuireButton>
        </QuireSpace>
      </article>
      <QuireButton v-if="result.moreDesigns" :disabled="blocked" size="xs" variant="text" @click="emit('draft', result.moreDesigns)">{{ zh ? "换一组方向" : "Request other directions" }}</QuireButton>
    </template>
    <QuireTypography v-if="chosen" variant="helper">{{ zh ? "已采用，发送草稿后继续" : "Applied. Send the draft to continue" }} · {{ chosen }}</QuireTypography>
    <QuireSpace gap="inlineTight" block>
      <QuireButton v-if="result.show" size="xs" variant="soft" @click="result.show() ? emit('located') : stale()">{{ zh ? "查看修改" : "Show changes" }}</QuireButton>
      <QuireButton v-if="result.compare && !chosen" size="xs" variant="soft" :disabled="blocked" @click="compare()">{{ zh ? "对比修改" : "Compare changes" }}</QuireButton>
      <QuireButton v-if="!result.designs" size="xs" variant="text" :disabled="blocked" @click="emit('draft', zh ? '基于刚才的修改，继续调整' : 'Continue revising the previous changes')">{{ zh ? "继续修改" : "Revise" }}</QuireButton>
      <QuireButton v-if="result.download" size="xs" variant="soft" :disabled="blocked" @click="download">{{ result.deliveryLabel ?? (zh ? "下载当前副本" : "Download current copy") }}</QuireButton>
      <QuireButton v-if="result.restore && !chosen" size="xs" variant="ghost" :disabled="blocked" data-ai-restore @click="confirming = true">{{ zh ? "恢复到修改前" : "Restore before edit" }}</QuireButton>
    </QuireSpace>
    <QuireTypography v-if="notice" role="status" variant="helper">{{ notice }}</QuireTypography>
    <DocumentComparison v-if="comparison" :comparison="comparison" :zh="zh" :index="index" :count="result.comparisonCount ?? 1" :busy="working" @move="compare" @close="comparison = undefined" />
    <QuireDialogRoot v-model:open="confirming">
      <QuireDialogContent :title="zh ? '恢复到本次修改前？' : 'Restore the document before this edit?'"
        :description="zh ? '这次及之后的助手修改会一起撤回。原对话会保留。其他人或你手动修改后，恢复将停止。' : 'This also reverts later assistant edits. Your original chat stays available. Other edits prevent restoration.'">
        <template #footer>
          <QuireButton size="sm" variant="ghost" @click="confirming = false">{{ zh ? '取消' : 'Cancel' }}</QuireButton>
          <QuireButton size="sm" :disabled="blocked" variant="soft" data-ai-restore-document @click="restore(false)">{{ zh ? '仅恢复文档' : 'Document only' }}</QuireButton>
          <QuireButton v-if="joint" size="sm" :disabled="blocked" data-ai-restore-both @click="restore(true)">{{ zh ? '恢复文档并从此前对话继续' : 'Restore and resume earlier chat' }}</QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </section>
</template>
