<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireDiffViewer, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatComparison } from "../../document/types";
import { chatComparisonView, chatResultLabels } from "../../document/result";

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
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Release the comparison when the dialog closes. */
  close: [];
  /** Move to another change without replacing the dialog. */
  move: [index: number];
}>();
const view = computed(() => chatComparisonView(props.comparison, props.locale));
const text = computed(() => chatResultLabels(props.locale));
</script>

<template>
  <QuireDialogRoot :open="true" @update:open="value => { if (!value) emit('close'); }">
    <QuireDialogContent :title="text.compare" :description="comparison.label">
      <QuireDiffViewer v-if="comparison.kind === 'text'" :patch="view.patch" :label="comparison.label" :max-height="320" />
      <div v-else class="qk-ai-chat__compare" tabindex="0">
        <template v-for="side in view.sides" :key="side.label">
          <QuireTypography variant="control">{{ side.label }}</QuireTypography>
          <img v-if="side.src" :src="side.src" :alt="side.label" />
          <QuireTypography v-else variant="helper">{{ side.missing }}</QuireTypography>
        </template>
      </div>
      <template #footer>
        <template v-if="count > 1">
          <QuireButton size="sm" variant="ghost" :disabled="busy || !index" @click="emit('move', index - 1)">{{ text.previous }}</QuireButton>
          <QuireTypography variant="helper" aria-live="polite">{{ index + 1 }} / {{ count }}</QuireTypography>
          <QuireButton size="sm" variant="ghost" :disabled="busy || index + 1 >= count" @click="emit('move', index + 1)">{{ text.next }}</QuireButton>
        </template>
        <QuireButton size="sm" @click="emit('close')">{{ text.close }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
