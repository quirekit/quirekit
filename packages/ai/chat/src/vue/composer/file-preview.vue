<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import { chatFileRange, moveChatFile, openChatFile, renderChatFilePage } from "../../attachments/display/preview";
import type { AttachmentCursor } from "../../attachments/display/types";
import type { AiChatSnapshot } from "../../types";

const props = defineProps<{
  /** Conversation owning both the draft and the sent file references. */
  readonly snapshot: AiChatSnapshot;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const cursor = shallowRef<AttachmentCursor>();
const open = ref(false);
const zh = computed(() => props.locale === "zh-CN");
const range = computed(() => cursor.value && chatFileRange(cursor.value, props.locale));
const image = ref("");
const failed = ref(false);
watch([open, cursor], ([visible, current], _, cleanup) => {
  image.value = "";
  failed.value = false;
  if (!visible || !current?.picture) return;
  const request = new AbortController();
  cleanup(() => request.abort());
  void renderChatFilePage(current, request.signal).then(url => {
    if (request.signal.aborted) return;
    failed.value = !url;
    image.value = url ?? "";
  });
});

/** @param id - Selected file. @param page - Section. @param line - Citation line. @param picture - Render the local original. */
function preview(id: string, page = 1, line = 1, picture = false): void {
  const selected = openChatFile(props.snapshot, id, page, line, picture);
  if (!selected) return;
  cursor.value = selected;
  open.value = true;
}

/** @param direction - Read the next or preceding section or text chunk. */
function move(direction: 1 | -1): void {
  if (cursor.value) cursor.value = moveChatFile(cursor.value, direction);
}
defineExpose({ preview });
</script>

<template>
  <QuireDialogRoot v-model:open="open">
    <QuireDialogContent v-if="cursor && range" :title="cursor.file.name" :description="range.description">
      <template v-if="cursor.picture">
        <img v-if="image" :src="image" :alt="cursor.file.name" class="qk-ai-chat__file-page" />
        <span v-else role="status">{{ failed ? (zh ? '请重新添加原件后查看此页。' : 'Reattach the original to view this page.') : (zh ? '正在读取…' : 'Loading…') }}</span>
      </template>
      <template v-else>
        <QuireSpace justify="between" block>
          <QuireTypography variant="control">{{ range.section }}</QuireTypography>
          <QuireTypography variant="helper">{{ range.position }}</QuireTypography>
        </QuireSpace>
        <div :key="range.key" class="qk-ai-chat__file-preview" tabindex="0">{{ range.text }}</div>
      </template>
      <template v-if="!cursor.picture" #footer>
        <QuireButton size="sm" variant="text" :disabled="!range.hasPrevious" @click="move(-1)">{{ zh ? '上一段' : 'Previous' }}</QuireButton>
        <QuireButton size="sm" variant="text" :disabled="!range.hasNext" @click="move(1)">{{ zh ? '下一段' : 'Next' }}</QuireButton>
        <QuireButton size="sm" @click="open = false">{{ zh ? '关闭' : 'Close' }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
