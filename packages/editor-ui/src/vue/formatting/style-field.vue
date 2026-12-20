<script setup lang="ts">
import { QuireSelect, QuireToolbarField } from "@quirekit/ui/vue";
import type { EditorUIStyleFieldProps } from "./types";
defineProps<EditorUIStyleFieldProps>();
const emit = defineEmits<{ select: [value: string | number | null | undefined] }>();
</script>
<template>
  <QuireToolbarField v-slot="{ size }" :label="scope.item.label" :tooltip="scope.item.tooltip" :disabled="scope.disabled" :expanded="scope.expanded" width="80px">
    <QuireSelect width="100%" content-width="max-content" :size="size" :label="scope.item.label" :disabled="scope.disabled"
      :items="items" :placeholder="placeholder" :model-value="value ?? ''" :open="scope.expanded" :content-props="contentProps ?? {}"
      @update:open="scope.setExpanded($event === true)" @update:model-value="emit('select', $event)">
      <template #item="{ item }"><slot name="item" :item="item">{{ item.label }}</slot></template>
    </QuireSelect>
  </QuireToolbarField>
</template>
