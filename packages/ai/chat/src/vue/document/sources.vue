<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireChatProcess, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatEvidence } from "../../attachments/types";

const props = defineProps<{
  /** Verified reads for one turn. */
  readonly data: unknown;
  /** Display language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ preview: [id: string, page: number, line?: number, picture?: boolean]; resume: [id: string, scope: string] }>();
const zh = computed(() => props.locale === "zh-CN");
const log = computed(() => props.data as { evidence: AiChatEvidence[]; messageId: string; pending?: boolean });
const groups = computed(() => {
  const files = new Map<string, AiChatEvidence[]>();
  for (const source of log.value.evidence) {
    if (!files.has(source.fileId)) files.set(source.fileId, []);
    files.get(source.fileId)!.push(source);
  }
  return [...files.values()].map(rows => ({ audit: rows.some(row => row.kind === "coverage"), rows: rows.filter(row => row.kind !== "coverage"), last: [...rows].reverse().find(row => row.total !== undefined) ?? rows[0]! }));
});
const labels = computed(() => zh.value ? { coverage: "覆盖", body: "正文", match: "命中", range: "区域", picture: "页图", index: "目录" }
  : { coverage: "Coverage", body: "Text", match: "Match", range: "Cells", picture: "Page", index: "Index" });
</script>
<template>
  <QuireChatProcess :process-id="log.messageId + '-reads'" icon="fileText" :title="zh ? '附件读取记录' : 'Attachment reads'" :default-open="groups.some(group => group.audit && group.last.missing?.length)" :meta="String(groups.length)">
    <div v-for="{ rows, last, audit } in groups" :key="last.fileId">
      <QuireTypography as="div" variant="helper">{{ last.name }}
        <template v-if="last.total">{{ zh ? '本轮完整读取' : 'Full sections this turn' }} {{ last.complete }} / {{ last.total }}</template>
      </QuireTypography>
      <div v-if="audit && last.missing?.length && !log.pending">{{ zh ? '尚未完整读取的部分' : 'Still unread' }} {{ last.missing.join(', ') }}</div>
      <QuireButton v-for="(row, index) in rows" :key="index" variant="text" size="sm" @click="emit('preview', row.fileId, row.part, row.from, row.kind === 'picture')">
        {{ labels[row.kind] }} {{ row.part }} {{ row.range ?? (row.from ? 'L' + row.from + (row.to !== row.from ? '–' + row.to : '') : '') }}
      </QuireButton>
      <QuireButton v-if="last.missing?.length && !log.pending" variant="soft" size="sm"
        @click="emit('resume', log.messageId, (zh ? '按目录核对遗漏，优先读取 ' : 'Check the index for omissions, starting with ') + last.name + ' · ' + last.missing.join(', '))">
        {{ zh ? '继续核对未读部分' : 'Review unread sections' }}
      </QuireButton>
    </div>
  </QuireChatProcess>
</template>
