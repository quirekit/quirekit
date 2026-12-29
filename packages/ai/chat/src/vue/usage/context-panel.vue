<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireSelect } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import { contextDisplay, selectChatContextLimit } from "../../session/usage/display";

const props = defineProps<{
  /** Active workspace. */
  readonly controller: AiChatController;
  /** Displayed conversation. */
  readonly snapshot: AiChatSnapshot;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
defineEmits<{ /** Compact the conversation now. */ compact: [] }>();
const zh = computed(() => props.locale === "zh-CN");
const display = computed(() => contextDisplay(props.snapshot, props.controller.options, props.locale));
const limit = computed(() => display.value.limit);
</script>

<template>
  <div class="qk-ai-context">
    <div class="qk-ai-context__head"><strong>{{ zh ? '上下文' : 'Context' }}</strong><span>{{ display.amount }}</span></div>
    <div v-if="display.bar" class="qk-ai-context__bar" role="img" :aria-label="display.bar.label">
      <i :style="{ inlineSize: display.bar.value }"></i><b v-if="display.bar.marker" :style="{ insetInlineStart: display.bar.marker }"></b>
    </div>
    <p v-if="display.boundary" class="qk-ai-context__boundary">{{ display.boundary }}</p>
    <div class="qk-ai-context__row">
      <span>{{ zh ? '可用上下文' : 'Usable context' }}</span>
      <QuireSelect v-if="limit.choices.length > 1" size="xs" width="168px" :label="zh ? '可用上下文' : 'Usable context'" :disabled="snapshot.pending"
        :items="limit.choices" :model-value="limit.value" @update:model-value="selectChatContextLimit(controller, $event)" />
      <span v-else>{{ limit.choices[0]?.label }}</span>
    </div>
    <p v-if="limit.choices.length > 1" class="qk-ai-context__help">{{ zh ? '调大能保留更多原文，每次请求的费用也会增加。' : 'A larger size keeps more of the original conversation and costs more per request.' }}</p>
    <div v-if="display.canCompact" class="qk-ai-context__row">
      <span class="qk-ai-context__help">{{ zh ? '输入 /compact 加说明，可指定要保留的重点' : 'Type /compact with a note to say what to keep' }}</span>
      <QuireButton size="xs" variant="soft" :disabled="!display.compactable" data-ai-compact @click="$emit('compact')">{{ zh ? '立即压缩' : 'Compact now' }}</QuireButton>
    </div>
  </div>
</template>
