<script setup lang="ts" generic="Name extends string">
import { QuireButton, QuireField, QuireInput, QuireTextarea } from "@quirekit/ui/vue";

defineProps<{
  /** Localized field descriptions and product-specific keys. */
  fields: readonly { name: Name; label: string; rows?: number; placeholder?: string }[];
  /** Read-only snapshot of the host's draft. */
  draft: Readonly<Record<Name, string>>;
  /** Input permission including stale state. */
  readOnly: boolean;
  /** Allow reloading or discarding local changes. */
  canReset: boolean;
  /** Host validation of the current draft. */
  canApply: boolean;
  /** Optional read-only or failure message. */
  notice: string;
  /** Short guidance before the fields. */
  hint: string;
  /** Host-specific effect of applying properties. */
  note: string;
  /** Localized reset or reload label. */
  resetLabel: string;
  /** Localized commit label. */
  applyLabel: string;
}>();
const emit = defineEmits<{ change: [field: Name, value: string]; reset: []; apply: [] }>();
</script>

<template>
  <form class="qk-editor-properties" data-document-properties @submit.prevent="canApply && emit('apply')">
    <p class="qk-layout-note">{{ hint }}</p>
    <QuireField v-for="field in fields" :key="field.name" :label="field.label" width="100%">
      <template #default="{ controlProps }">
        <QuireTextarea v-if="field.rows" v-bind="controlProps" :model-value="draft[field.name]" :read-only="readOnly"
          :rows="field.rows" :placeholder="field.placeholder ?? ''" resize="vertical" width="100%" size="sm"
          @update:model-value="emit('change', field.name, $event)" />
        <QuireInput v-else v-bind="controlProps" :model-value="draft[field.name]" :read-only="readOnly"
          :placeholder="field.placeholder ?? ''" width="100%" size="sm" @update:model-value="emit('change', field.name, $event)" />
      </template>
    </QuireField>
    <p v-if="notice" class="qk-editor-properties__notice" role="status">{{ notice }}</p>
    <div class="qk-editor-form-actions">
      <QuireButton type="button" variant="outline" :disabled="!canReset" @click="emit('reset')">{{ resetLabel }}</QuireButton>
      <QuireButton type="submit" color="primary" variant="solid" :disabled="!canApply">{{ applyLabel }}</QuireButton>
    </div>
    <p class="qk-layout-note">{{ note }}</p>
  </form>
</template>
