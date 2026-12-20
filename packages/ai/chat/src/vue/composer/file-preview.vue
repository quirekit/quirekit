<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatAttachment } from "../../attachments/types";
import type { AiChatSnapshot } from "../../types";

const props = defineProps<{
  /** Conversation owning both the draft and the sent file references. */
  readonly snapshot: AiChatSnapshot;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const file = shallowRef<AiChatAttachment>();
const open = ref(false);
const part = ref(0);
const offset = ref(0);
const zh = computed(() => props.locale === "zh-CN");
const parts = computed(() => file.value?.parts ?? [{ name: "", text: file.value?.data ?? "" }]);
const section = computed(() => parts.value[part.value]);
const chunk = 8000;
const text = computed(() => section.value?.text ?? "");
const end = computed(() => {
  const next = Math.min(text.value.length, offset.value + chunk);
  return /[\uD800-\uDBFF]/u.test(text.value.charAt(next - 1)) ? next + 1 : next;
});
const positions: number[] = [];
const pagePicture = ref<number>();
const image = ref("");
const failed = ref(false);
watch([open, file, pagePicture], ([visible, current, page], _, cleanup) => {
  image.value = "";
  failed.value = false;
  if (!visible || page === undefined) return;
  if (!current?.renderPages) { failed.value = true; return; }
  const request = new AbortController();
  cleanup(() => request.abort());
  void current.renderPages([page], false, request.signal).then(pictures => {
    if (request.signal.aborted) return;
    const picture = pictures[0];
    if (!picture || !/^image\/(png|jpeg|webp)$/u.test(picture.mimeType)) { failed.value = true; return; }
    image.value = "data:" + picture.mimeType + ";base64," + picture.data;
  }).catch(() => { if (!request.signal.aborted) failed.value = true; });
});

/** Match attachment_read's one-thousand-code-point lines, including long paragraphs and CRLF.
 * @param value - Raw section text. @param target - One-based line. @returns UTF-16 position for the preview.
 */
function lineOffset(value: string, target: number): number {
  if (target <= 1) return 0;
  let n = 1;
  for (const logical of value.matchAll(/[^\n]*\n|[^\n]+$/gu)) {
    const body = logical[0].replace(/\r?\n$/u, "");
    if (body.length <= 1000) {
      if (n++ === target) return logical.index ?? 0;
    } else for (const chunk of body.matchAll(/.{1,1000}/gsu)) {
      if (n++ === target) return (logical.index ?? 0) + (chunk.index ?? 0);
    }
  }
  return 0;
}

/** @param picture - Show the actual local page. @param page - One-based section. @param line - One-based line. @param id - File explicitly opened on a draft or sent message. */
function preview(id: string, page = 1, line = 1, picture = false): void {
  const match = props.snapshot.draftAttachments?.find(item => item.id === id)
    ?? props.snapshot.messages.find(message => message.attachments?.some(item => item.id === id))?.attachments?.find(item => item.id === id);
  if (!match || match.kind === "image") return;
  file.value = match;
  part.value = Math.max(0, Math.min(page - 1, parts.value.length - 1));
  positions.length = 0;
  pagePicture.value = picture ? page : undefined;
  offset.value = lineOffset(text.value, line);
  for (let pos = 0; pos < offset.value; pos += chunk) positions.push(pos);
  open.value = true;
}

/** @param direction - Read the next or preceding section or text chunk. */
function move(direction: 1 | -1): void {
  if (direction === 1 && end.value < text.value.length) {
    positions.push(offset.value);
    offset.value = end.value;
  } else if (direction === -1 && positions.length) {
    offset.value = positions.pop()!;
  } else {
    part.value += direction;
    positions.length = 0;
    offset.value = 0;
  }
}
defineExpose({ preview });
</script>

<template>
  <QuireDialogRoot v-model:open="open">
    <QuireDialogContent v-if="file" :title="file.name"
      :description="pagePicture ? (zh ? '原件第 ' + pagePicture + ' 页' : 'Original page ' + pagePicture) : zh ? '此处仅显示本地提取的文字，版式请查看原文件。' : 'Text extracted locally. Check the original for layout.'">
      <template v-if="pagePicture">
        <img v-if="image" :src="image" :alt="file.name" class="qk-ai-chat__file-page" />
        <span v-else role="status">{{ failed ? (zh ? '请重新添加原件后查看此页。' : 'Reattach the original to view this page.') : (zh ? '正在读取…' : 'Loading…') }}</span>
      </template>
      <template v-else>
      <QuireSpace justify="between" block>
        <QuireTypography variant="control">{{ section?.name || (zh ? '文本' : 'Text') }}</QuireTypography>
        <QuireTypography variant="helper">{{ part + 1 }} / {{ parts.length }}</QuireTypography>
      </QuireSpace>
      <div :key="part + '-' + offset" class="qk-ai-chat__file-preview" tabindex="0">{{ text.slice(offset, end) || (zh ? '本页没有可提取的文字' : 'No text on this page') }}</div>
      </template>
      <template v-if="!pagePicture" #footer>
        <QuireButton size="sm" variant="text" :disabled="!part && !offset" @click="move(-1)">{{ zh ? '上一段' : 'Previous' }}</QuireButton>
        <QuireButton size="sm" variant="text" :disabled="part + 1 === parts.length && end === text.length" @click="move(1)">{{ zh ? '下一段' : 'Next' }}</QuireButton>
        <QuireButton size="sm" @click="open = false">{{ zh ? '关闭' : 'Close' }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
