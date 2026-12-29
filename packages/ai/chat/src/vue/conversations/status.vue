<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger, QuireProgress, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import ContextPanel from "../usage/context-panel.vue";
import { chatContextStatus } from "../../session/usage/display";

const props = defineProps<{
  /** Active workspace. */
  readonly controller: AiChatController;
  /** Displayed conversation. */
  readonly snapshot: AiChatSnapshot;
  /** Short note in place of the status, such as why nothing was compacted. */
  readonly notice?: string | undefined;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ /** Compact the conversation to free context. */ compact: [] }>();

const open = ref(false);
const zh = computed(() => props.locale === "zh-CN");
const status = computed(() => chatContextStatus(props.snapshot, props.locale));
/** Closes the panel so the marker in the conversation is visible. */
function compact(): void {
  open.value = false;
  emit("compact");
}
</script>

<template>
  <div v-if="notice" class="qk-ai-chat__status" role="status" data-ai-chat-status><QuireTypography as="span" variant="helper">{{ notice }}</QuireTypography></div>
  <div v-else-if="status.thinking !== undefined || status.share !== undefined" class="qk-ai-chat__status" data-ai-chat-status>
    <QuireTypography v-if="status.thinking !== undefined" as="span" variant="helper">{{ status.thinking }}</QuireTypography>
    <QuirePopoverRoot v-if="status.share !== undefined" v-model:open="open" placement="top-end">
      <QuirePopoverTrigger as-child>
        <QuireButton class="qk-ai-chat__status-context" size="xs" variant="ghost" :title="zh ? '到 100% 时自动压缩较早的对话' : 'Earlier messages are compacted automatically at 100%'" data-ai-context-trigger>
          <template #leading><QuireProgress class="qk-ai-chat__status-meter" shape="circle" size="sm" :circle-size="12" :circle-thickness="2" :model-value="status.share" tone="primary" :label="status.label" :show-value="false" :show-label="false" /></template>
          {{ status.label }}
        </QuireButton>
      </QuirePopoverTrigger>
      <QuirePopoverContent width="min(312px, calc(100vw - 24px))" :show-arrow="false" border="subtle" padding="none">
        <ContextPanel v-if="open" class="qk-ai-context--popover" :controller="controller" :snapshot="snapshot" :locale="locale" @compact="compact" />
      </QuirePopoverContent>
    </QuirePopoverRoot>
  </div>
</template>
