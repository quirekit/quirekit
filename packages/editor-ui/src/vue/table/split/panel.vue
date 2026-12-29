<script setup lang="ts">
import { QuireButton, QuireField, QuireInputNumber, QuireSpace } from "@quirekit/ui/vue";
import type { EditorUITableSplitPanelProps } from "./types";
import "./panel.css";
import { computed } from "vue";
import { editorUITableSplitFields } from "../../../controls/table/split/fields";
const props = defineProps<EditorUITableSplitPanelProps>();
const model = computed(() => editorUITableSplitFields(props.label));
const emit = defineEmits<{
  /** Updates only the local draft. */ "update:rows": [value: string];
  /** Updates only the local draft. */ "update:columns": [value: string];
  /** Requests one owner-validated atomic split. */ apply: [];
}>();
</script>
<template>
  <QuireSpace orientation="vertical" gap="inline" class="qk-editor-table-split" data-table-split>
    <QuireField v-for="field in model.fields" :key="field.key" :label="field.caption" width="100%">
      <template #default="{ controlProps }">
        <QuireInputNumber v-bind="{ ...controlProps, ...model.limits }" :model-value="props[field.key]" :label="field.label"
          :disabled="disabled" @update:model-value="field.key === 'columns' ? emit('update:columns', $event) : emit('update:rows', $event)"
          @keydown.enter.prevent="available && !disabled && emit('apply')" />
      </template>
    </QuireField>
    <p>{{ model.hint }}</p>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <QuireButton :disabled="!available || disabled" @click="emit('apply')">{{ model.apply }}</QuireButton>
  </QuireSpace>
</template>
