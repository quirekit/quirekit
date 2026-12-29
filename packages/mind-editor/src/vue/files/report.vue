<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { createQuireKitToaster, QuireCollapsible, QuireToaster } from "@quirekit/ui/vue";
import { computed, onBeforeUnmount, watch, type PropType } from "vue";
import type { MindEditorImportReport } from "../../ui/files/types";
import { mindEditorImportFeedback } from "../../ui/files/catalog";
import FeedbackDialog from "../feedback/dialog.vue";
const { t } = useMindEditorMessages();
const props = defineProps({
  /** Lightweight feedback for the last completed import. */
  report: { type: Object as PropType<MindEditorImportReport | null>, default: null },
  /** Returns keyboard ownership to the imported canvas after closing a warning. */
  finalFocusEl: { type: Function as PropType<() => HTMLElement | null>, required: true },
});
const emit = defineEmits<{ /** Dismisses feedback and restores canvas focus. */ close: [] }>();
const toaster = createQuireKitToaster({ placement: "bottom-end", duration: 3000, max: 1 });
const feedback = computed(() => mindEditorImportFeedback(props.report,t));
watch(() => props.report, () => {
  toaster.remove();
  if (feedback.value.success) toaster.success(feedback.value.success);
});
onBeforeUnmount(() => toaster.remove());
</script>

<template>
  <QuireToaster :toaster="toaster" />
  <FeedbackDialog :message="feedback.message"
    :title="feedback.title" detailed :dismiss-label="t('backEditor')" :final-focus-el="finalFocusEl" @close="emit('close')">
    <template v-if="report?.diagnostics.length">
      <p>{{ report.name }}</p>
      <QuireCollapsible class="qk-mind-editor__file-differences" :title="t('conversionDetails')" variant="plain" trigger-variant="text" indicator-placement="inline">
        <p>{{ feedback.help }}</p>
        <ul><li v-for="(item, index) in feedback.differences" :key="index"><code>{{ item.path }}</code><br />{{ item.label }}<br /><small>{{ item.message }}</small></li></ul>
        <p v-if="feedback.truncated">{{ t('firstDifferences') }}</p>
      </QuireCollapsible>
    </template>
  </FeedbackDialog>
</template>
