<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireDiffViewer, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatComparison } from "../../document/types";
import { createReviewDiff } from "../review-diff";

const props = defineProps<{
  /** Live, user-requested local comparison. */
  readonly comparison: AiChatComparison;
  /** Displayed zero-based comparison. */
  readonly index: number;
  /** Total number of affected locations. */
  readonly count: number;
  /** Prevent duplicate asynchronous loads. */
  readonly busy: boolean;
  /** Language of the host. */
  readonly zh: boolean;
}>();
const emit = defineEmits<{
  /** Release the comparison when the dialog closes. */
  close: [];
  /** Move to another change without replacing the dialog. */
  move: [index: number];
}>();
const patch = computed(() => props.comparison.kind === "text" ? createReviewDiff(props.comparison.before, props.comparison.after) : "");
const sides = computed(() => [
  { label: props.zh ? "修改前" : "Before", src: props.comparison.before, missing: props.zh ? "新增幻灯片" : "Slide added" },
  { label: props.zh ? "修改后" : "After", src: props.comparison.after, missing: props.zh ? "已删除幻灯片" : "Slide removed" }
]);
</script>

<template>
  <QuireDialogRoot :open="true" @update:open="value => { if (!value) emit('close'); }">
    <QuireDialogContent :title="zh ? '对比修改' : 'Compare changes'" :description="comparison.label">
      <QuireDiffViewer v-if="comparison.kind === 'text'" :patch="patch" :label="comparison.label" :max-height="320" />
      <div v-else class="qk-ai-chat__compare" tabindex="0">
        <template v-for="side in sides" :key="side.label">
          <QuireTypography variant="control">{{ side.label }}</QuireTypography>
          <img v-if="side.src" :src="side.src" :alt="side.label" />
          <QuireTypography v-else variant="helper">{{ side.missing }}</QuireTypography>
        </template>
      </div>
      <template #footer>
        <template v-if="count > 1">
          <QuireButton size="sm" variant="ghost" :disabled="busy || !index" @click="emit('move', index - 1)">{{ zh ? '上一处' : 'Previous' }}</QuireButton>
          <QuireTypography variant="helper" aria-live="polite">{{ index + 1 }} / {{ count }}</QuireTypography>
          <QuireButton size="sm" variant="ghost" :disabled="busy || index + 1 >= count" @click="emit('move', index + 1)">{{ zh ? '下一处' : 'Next' }}</QuireButton>
        </template>
        <QuireButton size="sm" @click="emit('close')">{{ zh ? '关闭' : 'Close' }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
