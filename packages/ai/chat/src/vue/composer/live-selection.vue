<script setup lang="ts">
import { shallowRef, watch } from "vue";
import type { AiChatDraftSelection } from "../../types";
import SelectionQuote from "./selection-quote.vue";

const props = defineProps<{
  /** Conversation-owned quote source. Only this mounted row follows editor selection changes. */
  readonly source: AiChatDraftSelection;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ /** Return focus to the input after the remove button disappears. */ removed: [] }>();
const quote = shallowRef<ReturnType<AiChatDraftSelection["read"]>>(null);
watch(() => props.source, (source, _, onCleanup) => {
  quote.value = source.read();
  onCleanup(source.subscribe(() => { quote.value = source.read(); }));
}, { immediate: true });
</script>

<template>
  <SelectionQuote v-if="quote" :excerpt="quote.excerpt" :locale="locale" removable @remove="source.dismiss(); emit('removed')" />
</template>
