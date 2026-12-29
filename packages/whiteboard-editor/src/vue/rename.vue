<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { createTheme, quireIconRegistry } from "@quirekit/ui";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireInput, QuireIconProvider, QuireThemeProvider } from "@quirekit/ui/vue";
import { renameWhiteboard, whiteboardNameLimit } from "../ui/rename";
import { useWhiteboardMessages } from "./messages";
import type { WhiteboardDialogProps } from "./types";

const props = defineProps<WhiteboardDialogProps>(), emit = defineEmits<{ /** Returns target ownership. */ close: [] }>();
const { text, failure } = useWhiteboardMessages();
const title = ref(props.request.document.title), error = ref<unknown>();
const theme = computed(() => props.theme ?? createTheme());
const busy = ref(false);
watch(() => props.request, request => { title.value = request.document.title; error.value = undefined; busy.value = false; });
/** Commit once and ignore receipts from a task that no longer owns this name field. */
async function save(): Promise<void> {
  if (busy.value) return;
  const {request} = props;
  busy.value = true;
  error.value = undefined;
  try {
    await renameWhiteboard(request,title.value);
    if (request === props.request) emit("close");
  } catch (reason) {
    if (request === props.request) error.value = reason;
  } finally {
    if (request === props.request) busy.value = false;
  }
}
</script>
<template>
  <QuireThemeProvider :theme="theme"><QuireIconProvider :registry="quireIconRegistry">
    <QuireDialogRoot :open="true" :close-on-interact-outside="false" @update:open="value => { if (!value && !busy) emit('close'); }">
      <QuireDialogContent :title="text.renameBoard" size="mini" height="auto" :busy="busy" :show-close="!busy" class="qk-whiteboard-rename" :error-text="error ? failure(error) : ''">
        <form @submit.prevent="save"><QuireField :label="text.name"><QuireInput v-model="title" :aria-label="text.name" :maxlength="whiteboardNameLimit" :disabled="busy" autofocus /></QuireField></form>
        <template #footer><QuireButton variant="ghost" :disabled="busy" @click="emit('close')">{{ text.cancel }}</QuireButton><QuireButton variant="solid" color="primary" :disabled="busy" @click="save">{{ text.saveName }}</QuireButton></template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireIconProvider></QuireThemeProvider>
</template>
