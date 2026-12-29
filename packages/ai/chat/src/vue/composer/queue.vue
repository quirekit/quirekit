<script setup lang="ts">
import { QuireButton, QuireIcon, QuireIconButton, QuireTypography } from "@quirekit/ui/vue";
import { computed } from "vue";
import { chatQueueLabels } from "../../composer/presentation";
import SelectionQuote from "./selection-quote.vue";
import type { AiChatQueuedRequest } from "../../types";

const props = defineProps<{
  /** Unsent requests in execution order. */
  readonly requests: readonly AiChatQueuedRequest[];
  /** A stopped or failed turn left the remaining requests awaiting resumption. */
  readonly paused: boolean;
  /** Presentation language. */
  readonly locale: "zh-CN" | "en";
}>();
defineEmits<{
  /** Move one queued prompt back to the editable draft. */
  edit: [id: string];
  /** Drop one unsent prompt. */
  remove: [id: string];
  /** Explicitly restart a paused queue. */
  resume: [];
}>();
const text = computed(() => chatQueueLabels(props.requests.length, props.paused, props.locale));
</script>

<template>
  <section class="qk-ai-chat__queue" :aria-label="text.label">
    <div class="qk-ai-chat__queue-heading">
      <QuireTypography as="span" class="qk-ai-chat__queue-label" variant="helper" aria-live="polite" aria-atomic="true">
        <QuireIcon :name="text.icon" :size="16" />
        {{ text.status }}
      </QuireTypography>
      <QuireButton v-if="paused" color="primary" size="xs" variant="text" @click="$emit('resume')">{{ text.resume }}</QuireButton>
    </div>
    <ol class="qk-ai-chat__queue-list">
      <li v-for="item in requests" :key="item.id" class="qk-ai-chat__queue-item">
        <div class="qk-ai-chat__queue-content">
          <SelectionQuote v-if="item.selectionQuote !== undefined" :excerpt="item.selectionQuote" :locale="locale" />
          <QuireTypography as="span" variant="helper" class="qk-ai-chat__queue-prompt" dir="auto" :title="item.prompt">{{ item.prompt }}</QuireTypography>
          <QuireTypography v-if="item.attachments?.length" variant="helper">{{ item.attachments.map(file => file.name).join(" · ") }}</QuireTypography>
        </div>
        <QuireIconButton size="xs" variant="text" :label="text.edit + item.prompt" @click="$emit('edit', item.id)"><QuireIcon name="undo" :size="16" /></QuireIconButton>
        <QuireIconButton size="xs" variant="text" :label="text.remove + item.prompt" @click="$emit('remove', item.id)"><QuireIcon name="close" :size="16" /></QuireIconButton>
      </li>
    </ol>
  </section>
</template>
