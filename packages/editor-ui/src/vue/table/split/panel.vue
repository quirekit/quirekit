<script setup lang="ts">
import { QuireButton, QuireField, QuireInputNumber, QuireSpace } from "@quirekit/ui/vue";
import type { EditorUITableSplitPanelProps } from "./types";
defineProps<EditorUITableSplitPanelProps>();
const emit = defineEmits<{
  /** Updates only the local draft. */ "update:rows": [value: string];
  /** Updates only the local draft. */ "update:columns": [value: string];
  /** Requests one owner-validated atomic split. */ apply: [];
}>();
</script>
<template>
  <QuireSpace orientation="vertical" gap="inline" class="qk-editor-table-split" data-table-split>
    <QuireField :label="label('列数', 'Columns')" width="100%">
      <template #default="{ controlProps }">
        <QuireInputNumber v-bind="controlProps" :model-value="columns" :label="label('拆分列数', 'Split columns')"
          :min="1" :max="32" :step="1" :small-step="1" :clamp-value-on-blur="false" :disabled="disabled" width="100%"
          @update:model-value="emit('update:columns', $event)" @keydown.enter.prevent="available && !disabled && emit('apply')" />
      </template>
    </QuireField>
    <QuireField :label="label('行数', 'Rows')" width="100%">
      <template #default="{ controlProps }">
        <QuireInputNumber v-bind="controlProps" :model-value="rows" :label="label('拆分行数', 'Split rows')"
          :min="1" :max="32" :step="1" :small-step="1" :clamp-value-on-blur="false" :disabled="disabled" width="100%"
          @update:model-value="emit('update:rows', $event)" @keydown.enter.prevent="available && !disabled && emit('apply')" />
      </template>
    </QuireField>
    <p>{{ label('原有内容保留在左上单元格。', 'Existing content stays in the top-left cell.') }}</p>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <QuireButton :disabled="!available || disabled" @click="emit('apply')">{{ label('拆分单元格', 'Split cell') }}</QuireButton>
  </QuireSpace>
</template>
<style>
.qk-editor-table-split { width: 100%; padding-block-start: var(--qk-space-inline); }
.qk-editor-table-split p { margin: 0; color: var(--qk-color-text-secondary); font-size: 12px; line-height: 1.5; }
</style>
