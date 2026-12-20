<script setup lang="ts">
import { QuireButton, QuireDialogContent, QuireDialogRoot } from "@quirekit/ui/vue";

/** Texts of one question before a step that cannot be undone. */
interface Props {
  /** Question. */
  readonly title: string;
  /** Consequence. */
  readonly message: string;
  /** Label of the confirming button. */
  readonly action: string;
  /** Label of the cancelling button. */
  readonly cancel: string;
}

defineProps<Props>();
const emit = defineEmits<{ /** The user agreed. */ confirm: []; /** The user declined. */ close: [] }>();
</script>

<template>
  <QuireDialogRoot :open="true" @update:open="!$event && emit('close')">
    <QuireDialogContent :title="title" size="mini" height="auto" data-qk-not-prose>
      <p class="storage-text">{{ message }}</p>
      <template #footer>
        <QuireButton variant="soft" @click="emit('close')">{{ cancel }}</QuireButton>
        <QuireButton color="danger" variant="solid" @click="emit('confirm')">{{ action }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
