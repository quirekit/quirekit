<script setup lang="ts">
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { useBlockLocale } from "../localization/use-locale";
import { onBeforeUnmount, ref, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import { QuireButton, QuireDatePicker, QuireEmojiPicker } from "@quirekit/ui/vue";
import { bindInlineContentHost, inlineDateDraft } from "../../inline-content/host";
import type { InlineContentRequest } from "../../inline-content/types";
import { restoreBlockEditorFocus } from "../../ui/focus";
import DatePopup from "./date-popup.vue";

const { t, locale } = useBlockLocale();
const props = defineProps<{ /** Canonical owner. */ editor: Editor }>();
const request = shallowRef<InlineContentRequest | null>(null), date = ref<string | null>(null), error = ref("");
/** @param focus - Explicit completion restores input; outside interaction keeps its new owner. */
function close(focus = true): void { request.value = null; error.value = ""; if (focus) restoreBlockEditorFocus(props.editor); }
onBeforeUnmount(bindInlineContentHost(props.editor, source => {
  const draft = inlineDateDraft(source, locale.value);
  request.value = source; date.value = draft.date; error.value = draft.error;
}, () => !!request.value));
/** @param value - Complete chosen value. */
function save(value: string): void {
  if (!request.value || !props.editor.commands.applyBlockInlineContent(request.value, value)) { error.value = "内容无效或文档已变化，请关闭后重新打开"; return; }
  props.editor.commands.closeHistory(); close();
}
</script>
<template>
  <DatePopup v-if="request?.kind === 'date' && request.position !== undefined" :editor="editor" :request="request" :error="t(error)" @select="save" @close="close" />
  <EditorToolDialog v-else-if="request" open :restore-focus="false" @update:open="!$event && close()"
    :title="request.kind === 'date' ? t('正文日期') : t('插入表情')" :size="request.kind === 'date' ? 'mini' : 'small'" height="auto" :error-text="t(error)">
      <QuireDatePicker v-if="request.kind === 'date'" v-model="date" :label="t('日期')" :description="t('选择年、月、日')" width="100%" />
      <QuireEmojiPicker v-else autofocus @select="save($event.value)" />
      <template #footer>
        <QuireButton variant="text" @click="close">{{ t("取消") }}</QuireButton>
        <QuireButton v-if="request.kind === 'date'" :disabled="!date" @click="date && save(date)">{{ t("确认") }}</QuireButton>
      </template>
  </EditorToolDialog>
</template>
