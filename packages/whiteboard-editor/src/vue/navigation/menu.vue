<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireButton, QuireIcon, QuireIconButton, QuireDialogContent, QuireDialogRoot, QuireMenu, QuireAlert,
  QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import { whiteboardMenu } from "../../ui/header";
import { useWhiteboardMessages } from "../messages";
import type { BoardMenuProps } from "./types";

const props = defineProps<BoardMenuProps>();
const emit = defineEmits<{
  /** Restore an embedded checkpoint. */ restore: [];
  /** Discard only the inspected checkpoint. */ discard: [];
  /** Export the stored draft without overwriting the document. */ download: [];
  /** Forward board commands and file operations. */ select: [value: string];
}>();
const { locale, text, failure } = useWhiteboardMessages();
const menu = computed(() => whiteboardMenu(props.files, props.utilities, props.state, locale.value, props.disabled));
const confirming = ref(false), open = ref(false);
watch(() => props.state?.candidate?.token, () => { confirming.value = false; open.value = false; });
/** @param value - One menu operation. Only discard needs confirmation. */
function select(value: string): void {
  menu.value.activate(value, {
    restore: () => emit("restore"), download: () => emit("download"),
    discard: () => { confirming.value = true; }, select: key => emit("select", key)
  });
}
</script>

<template>
  <div v-if="menu.items.length" class="qk-whiteboard-editor__menu">
    <QuireTooltipRoot placement="bottom" :disabled="open">
      <QuireMenu :items="menu.items" :aria-label="menu.label" :lang="locale" :open="open"
        @update:open="open = !!$event" @select="select">
        <template #trigger>
          <QuireTooltipTrigger as-child>
            <QuireButton v-if="menu.pending" variant="ghost" color="primary">
              <template #leading><QuireIcon name="fileClock" /></template>{{ menu.label }}
            </QuireButton>
            <QuireIconButton v-else variant="ghost" :label="menu.label"><QuireIcon :name="menu.icon" /></QuireIconButton>
          </QuireTooltipTrigger>
        </template>
      </QuireMenu>
      <QuireTooltipContent :content="menu.label" />
    </QuireTooltipRoot>
    <QuireDialogRoot v-if="confirming && state?.candidate" :open="true" @update:open="confirming = !!$event">
      <QuireDialogContent class="qk-whiteboard-overlay" size="mini" height="auto" :title="text.discardDraft">
        <p class="qk-whiteboard-page-prompt">{{ text.discardWarning }}</p>
        <time class="qk-whiteboard-draft-time" :dateTime="new Date(state.candidate.updatedAt).toISOString()">
          {{ new Date(state.candidate.updatedAt).toLocaleString(locale) }}
        </time>
        <template #footer>
          <QuireButton variant="ghost" @click="confirming = false">{{ text.cancel }}</QuireButton>
          <QuireButton variant="solid" color="danger" :disabled="disabled"
            @click="confirming = false; emit('discard')">{{ text.confirmDiscard }}</QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
    <QuireAlert v-if="error || state?.candidate && state.error" class="qk-whiteboard-editor__error" color="danger" role="alert"
      :description="failure(error || state?.error, 'storageUnavailable')" />
  </div>
</template>
