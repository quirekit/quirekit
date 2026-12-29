<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireEmptyState, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import type { AiChatAttachment } from "../../attachments/types";
import { conversationFiles, manageConversationFile } from "../../attachments/display/library";
import type { ConversationFileAction } from "../../attachments/display/types";
import { chatTools } from "../../session/choices/tools";

const props = defineProps<{
  /** Active workspace. */
  readonly controller: AiChatController;
  /** Displayed conversation. */
  readonly snapshot: AiChatSnapshot;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Show the local text of one file. */
  preview: [id: string];
  /** Add one file to the draft again. */
  attach: [file: AiChatAttachment];
}>();
const open = defineModel<boolean>("open", { required: true });
const zh = computed(() => props.locale === "zh-CN");
const busy = ref(false);
const notice = ref("");
const files = computed(() => open.value ? conversationFiles(props.snapshot.messages, props.controller.options, props.locale) : []);
let lifetime = new AbortController();
watch(() => props.snapshot.conversationId, () => { open.value = false; });
watch(open, (value, _, cleanup) => {
  if (!value) return;
  notice.value = "";
  lifetime = new AbortController();
  const current = lifetime;
  cleanup(() => current.abort());
});

/** @param file - Selected conversation item. @param action - Explicit file action. */
async function manage(file: AiChatAttachment, action: ConversationFileAction): Promise<void> {
  if (action === "attach" || action === "preview") {
    open.value = false;
    if (action === "attach") emit("attach", file);
    else emit("preview", file.id);
    return;
  }
  if (busy.value) return;
  busy.value = true;
  const result = await manageConversationFile(props.controller, file, action, props.locale, lifetime.signal);
  busy.value = false;
  if (result) notice.value = result.notice;
  if (result?.close) open.value = false;
}
</script>

<template>
  <QuireDialogRoot v-model:open="open">
    <QuireDialogContent :title="chatTools(locale).library[0].label" :width="540" height="auto">
      <QuireEmptyState v-if="!files.length" size="sm" :description="zh ? '这个对话还没有图片或文件，可以在输入框里添加。' : 'No images or files yet. Add them from the message box.'" />
      <div v-else class="qk-ai-chat__library">
        <QuireTypography as="div" variant="helper">{{ zh ? '移除会停止后续引用，已发送给模型的内容无法撤回。' : 'Removal prevents reuse. It cannot recall prior submissions.' }}</QuireTypography>
        <div v-for="entry in files" :key="entry.file.id" class="qk-ai-chat__library-group">
          <img v-if="entry.image" :alt="entry.file.name" :src="entry.image" width="72" />
          <div>{{ entry.description }}</div>
          <QuireSpace :wrap="true" gap="surfaceCompact">
            <QuireButton v-for="action in entry.actions" :key="action.id" size="sm" :variant="action.id === 'insert' ? 'soft' : 'text'"
              :disabled="action.id !== 'preview' && action.id !== 'attach' && (busy || snapshot.pending)"
              @click="manage(entry.file, action.id)">{{ action.label }}</QuireButton>
          </QuireSpace>
        </div>
      </div>
      <template v-if="notice" #footer><QuireTypography role="status" variant="helper">{{ notice }}</QuireTypography></template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
