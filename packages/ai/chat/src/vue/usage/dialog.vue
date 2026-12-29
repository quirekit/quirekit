<script setup lang="ts">
import { computed } from "vue";
import { QuireDialogContent, QuireDialogRoot, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import { conversationUsageRows } from "../../session/usage/display";
import ContextPanel from "./context-panel.vue";

const props = defineProps<{
  /** Active workspace. */
  readonly controller: AiChatController;
  /** Displayed conversation. */
  readonly snapshot: AiChatSnapshot;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ /** Compact the conversation now. */ compact: [] }>();
const open = defineModel<boolean>("open", { required: true });
const zh = computed(() => props.locale === "zh-CN");
const groups = computed(() => open.value ? conversationUsageRows(props.snapshot, props.controller.options.modelPrices, props.locale) : []);
/** Closes the dialog so the marker in the conversation is visible. */
function compact(): void {
  open.value = false;
  emit("compact");
}
</script>

<template>
  <QuireDialogRoot v-model:open="open">
    <QuireDialogContent :title="zh ? '上下文与用量' : 'Context and usage'" :width="460" height="auto">
      <div class="qk-ai-chat__library">
        <ContextPanel :controller="controller" :snapshot="snapshot" :locale="locale" @compact="compact" />
        <QuireTypography v-if="!groups.length" as="div" variant="helper">{{ zh ? '这个对话还没有模型用量。' : 'No model usage in this conversation yet.' }}</QuireTypography>
        <section v-for="group in groups" :key="group.id" class="qk-ai-usage qk-ai-chat__library-group" :aria-label="group.name">
          <div class="qk-ai-usage__row"><strong>{{ group.name }}</strong><span>{{ group.count }}</span></div>
          <dl class="qk-ai-usage__totals">
            <template v-for="[label, value] in group.rows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></template>
          </dl>
          <div v-if="group.report">{{ group.report }}</div>
        </section>
      </div>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
