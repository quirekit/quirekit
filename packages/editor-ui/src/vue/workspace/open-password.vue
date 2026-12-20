<script setup lang="ts">
import { ref, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireInput } from "@quirekit/ui/vue";

const props = defineProps<{
  /** File identity for the pending local request, absent while closed. */
  name: string | undefined;
  /** Localized opening prompt. */
  title: string;
  /** Product-specific handling of protected files. */
  description: string;
  /** Password field label. */
  label: string;
  /** Validation feedback for the last attempt. */
  error: string;
  /** Cancel action label. */
  cancelLabel: string;
  /** Submit action label. */
  openLabel: string;
  /** The host is checking the previous attempt. */
  busy?: boolean;
  /** Whether an empty attempt can be sent to the host. */
  allowEmpty?: boolean;
  /** Require an explicit dismissal in hosts with a pending file import. */
  persistent?: boolean;
  /** Dialog width preset. */
  size?: "mini" | "small";
  /** Destination for keyboard focus after closing. */
  finalFocusEl?: () => HTMLElement | null;
}>();
const emit = defineEmits<{ answer: [password: string | null]; closed: [] }>();
const field = ref<InstanceType<typeof QuireInput>>();
const draft = ref("");

/** @returns The native input for initial focus and validation retries. */
function input(): HTMLInputElement | null {
  return field.value?.$el.querySelector("input") ?? null;
}
watch(() => props.name, () => { draft.value = ""; }, { flush: "sync" });
watch([() => props.busy, () => props.error], () => {
  if (props.name !== undefined && props.error && !props.busy) input()?.focus();
}, { flush: "post" });

/** Clear the local field before handing an attempt to the file owner. */
function submit(): void {
  if (props.name === undefined || props.busy || (!props.allowEmpty && !draft.value)) return;
  const password = draft.value;
  draft.value = "";
  emit("answer", password);
}

/** Dismiss without submitting the draft. */
function cancel(): void {
  draft.value = "";
  emit("answer", null);
}
</script>

<template>
  <QuireDialogRoot :open="name !== undefined" :initial-focus-el="input" :close-on-interact-outside="!persistent"
    v-bind="finalFocusEl ? { finalFocusEl } : {}" @update:open="!$event && cancel()" @exit-complete="emit('closed')">
    <QuireDialogContent as="form" :title="title" :description="description" :busy="busy" :size="size ?? 'mini'"
      height="auto" @submit.prevent="submit">
      <QuireField v-slot="{ controlProps }" :label="label" :invalid="!!error" :error-text="error">
        <QuireInput ref="field" v-model="draft" v-bind="controlProps" type="password" name="password"
          :invalid="!!error" autocomplete="off" width="100%" :disabled="busy" />
      </QuireField>
      <template #footer>
        <QuireButton type="button" variant="text" @click="cancel">{{ cancelLabel }}</QuireButton>
        <QuireButton type="submit" color="primary" variant="solid" :busy="busy"
          :disabled="busy || (!allowEmpty && !draft)">{{ openLabel }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
