<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireChatProcess, QuireTypography } from "@quirekit/ui/vue";
import { chatSourceGroups } from "../../transcript/content";
import type { ChatSourceLog } from "../../transcript/types";

const props = defineProps<{
  /** Verified reads for one turn. */
  readonly data: unknown;
  /** Display language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ preview: [id: string, page: number, line?: number, picture?: boolean]; resume: [id: string, scope: string] }>();
const log = computed(() => props.data as ChatSourceLog);
const view = computed(() => chatSourceGroups(log.value, props.locale));
</script>
<template>
  <QuireChatProcess :process-id="log.messageId + '-reads'" icon="fileText" :title="view.title" :default-open="view.open" :meta="String(view.groups.length)">
    <div v-for="group in view.groups" :key="group.id">
      <QuireTypography as="div" variant="helper">{{ group.name }} {{ group.coverage }}</QuireTypography>
      <div v-if="group.missing">{{ group.missing }}</div>
      <QuireButton v-for="({ row, label }, index) in group.links" :key="index" variant="text" size="sm"
        @click="emit('preview', row.fileId, row.part, row.from, row.kind === 'picture')">{{ label }}</QuireButton>
      <QuireButton v-if="group.resume" variant="soft" size="sm" @click="emit('resume', log.messageId, group.resume)">
        {{ view.action }}
      </QuireButton>
    </div>
  </QuireChatProcess>
</template>
