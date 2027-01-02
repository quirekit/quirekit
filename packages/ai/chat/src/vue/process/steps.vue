<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { QuireChatMessagePart, QuireCollapsible, QuireShimmer } from "@quirekit/ui/vue";
import LiveReasoning from "./live-reasoning.vue";
import { useElapsed } from "../format/elapsed";
import { chatProcessView } from "../../transcript/process/summary";
import type { ProcessSequence } from "../../transcript/process/types";

const props = defineProps<{
  /** Adjacent steps in their original message. */
  readonly sequence: ProcessSequence;
  /** Current presentation language. */
  readonly locale: "zh-CN" | "en";
  /** Whether the steps show while the reader has not chosen, such as during the answer. */
  readonly unfolded?: boolean | undefined;
}>();
const chosen = ref<boolean>();
const expandedReasoning = reactive(new Set<string>());
const view = computed(() => chatProcessView(props.sequence, props.locale));
const open = computed({ get: () => chosen.value ?? props.unfolded === true, set: value => { chosen.value = value; } });
const time = useElapsed(() => view.value.work, () => props.locale);

// Follow only a new stream. The reader can still collapse it while tokens arrive.
watch(() => view.value.live, (current, previous) => {
  if (previous) expandedReasoning.delete(previous);
  if (current) expandedReasoning.add(current);
}, { immediate: true });

/** @param id - Thought the reader opened or closed. @param value - Requested state. */
function toggleReasoning(id: string, value: boolean): void {
  if (value) expandedReasoning.add(id);
  else expandedReasoning.delete(id);
}
</script>

<template>
  <div class="qk-ai-chat__steps">
    <QuireCollapsible v-if="view.routine.length" v-model:open="open" class="qk-ai-work" :title="view.title" variant="plain" trigger-variant="text" indicator-placement="inline" lazy-mount>
      <template #trigger>
        <span class="qk-ai-work__line" :data-active="view.active !== undefined || undefined" data-ai-process>
          <QuireShimmer v-if="view.active" class="qk-ai-work__text" :text="view.title" />
          <span v-else class="qk-ai-work__text">{{ view.title }}</span>
          <span v-if="time" class="qk-ai-work__time">{{ time }}</span>
        </span>
      </template>
      <div class="qk-ai-work__steps">
        <QuireChatMessagePart v-for="{ part } in view.routine" :key="part.id" :part="part" :message-id="sequence.messageId"
          :open="part.kind === 'reasoning' ? expandedReasoning.has(part.id) : undefined"
          @update:open="part.kind === 'reasoning' && toggleReasoning(part.id, $event)">
          <template v-if="part.kind === 'reasoning' && part.state === 'streaming'" #reasoning="{ part: live }">
            <LiveReasoning v-if="expandedReasoning.has(live.id)" :text="live.text" :label="locale === 'zh-CN' ? '当前思考' : 'Current reasoning'" />
          </template>
        </QuireChatMessagePart>
      </div>
    </QuireCollapsible>
    <QuireChatMessagePart v-for="{ part } in view.attention" :key="part.id" :part="part" :message-id="sequence.messageId" />
  </div>
</template>
