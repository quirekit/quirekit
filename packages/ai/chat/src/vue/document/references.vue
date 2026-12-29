<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuireIcon, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import { locateChatReference } from "../../transcript/content";
import type { AiChatReference, AiChatReferences } from "../../document/types";

const props = defineProps<{
  /** Persisted link descriptions. */
  readonly data: unknown;
  /** Current editor, absent when revisiting an unsupported document. */
  readonly source?: AiChatReferences | undefined;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ located: [] }>();
const items = computed(() => props.data as readonly AiChatReference[]);
const failed = ref(false);
/** @param key - Editor target to reveal without making a model request. */
function jump(key: string): void {
  failed.value = !locateChatReference(props.source, key);
  if (!failed.value) emit("located");
}
</script>

<template>
  <QuireSpace gap="inlineTight" block>
    <QuireButton v-for="item in items" :key="item.key" :title="item.label" size="xs" variant="soft"
      :disabled="!source" data-ai-reference @click="jump(item.key)">
      <template #leading><QuireIcon name="link" :size="12" /></template>
      <span class="qk-ai-chat__reference">{{ item.label }}</span>
    </QuireButton>
  </QuireSpace>
  <QuireTypography v-if="failed" role="status" variant="helper">{{ locale === "zh-CN" ? "找不到原位置，请重新引用。" : "Location unavailable. Pick it again." }}</QuireTypography>
</template>
