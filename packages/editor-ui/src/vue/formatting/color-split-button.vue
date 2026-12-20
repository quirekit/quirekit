<script setup lang="ts">
import { QuireColorPicker, QuireIcon, QuireToolbarColorPickerDisclosure, QuireToolbarSplitButton } from "@quirekit/ui/vue";
import type { EditorUIColorSplitButtonProps } from "./types";

defineProps<EditorUIColorSplitButtonProps>();
const emit = defineEmits<{
  action: [];
  preview: [color: string];
  commit: [color: string];
  reset: [];
  "update:open": [open: boolean];
}>();
</script>

<template>
  <QuireToolbarSplitButton :label="label" :action-label="actionLabel ?? label" :disclosure-label="disclosureLabel"
    :disabled="disabled" :expanded="open" v-bind="actionState" popup="dialog" @action="emit('action')">
    <QuireIcon :name="icon" :accent-color="empty ? undefined : accentColor" :empty="empty" />
    <template #disclosure>
      <QuireColorPicker v-bind="pickerProps" :model-value="color" :reset-active="resetActive" :open="open"
        :label="pickerLabel ?? disclosureLabel" :disabled="disabled" :recent-colors="recentColors ?? []" :show-alpha="false"
        @update:model-value="emit('preview', $event)" @update:open="emit('update:open', $event)"
        @commit="emit('commit', $event)" @reset="emit('reset')">
        <template #trigger>
          <QuireToolbarColorPickerDisclosure v-bind="triggerAttributes" class="qk-toolbar__split-disclosure"
            :label="disclosureLabel" :disabled="disabled">
            <QuireIcon name="chevronDown" />
          </QuireToolbarColorPickerDisclosure>
        </template>
      </QuireColorPicker>
    </template>
  </QuireToolbarSplitButton>
</template>
