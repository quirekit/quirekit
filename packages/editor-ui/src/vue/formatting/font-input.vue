<script setup lang="ts">
import { QuireCombobox, QuireField } from "@quirekit/ui/vue";
import type { EditorUIFontInputProps, EditorUIFontSettingItem } from "./types";
withDefaults(defineProps<EditorUIFontInputProps>(), { open: undefined, allowCustomValue: false });
const emit = defineEmits<{ select: [value: string | null | undefined]; "update:open": [open: boolean] }>();
</script>

<template>
  <QuireField :label="label" :disabled="disabled" width="100%">
    <template #default="{ controlProps }">
      <QuireCombobox
        v-bind="controlProps" label="" :model-value="value" :items="options" :placeholder="placeholder ?? ''"
        :open="open" @update:open="emit('update:open', $event)" :allow-custom-value="allowCustomValue"
        :disabled="disabled" :loading="busy" :read-only="busy" :clearable="false" :content-props="contentProps ?? {}"
        width="100%" border="subtle" @update:model-value="emit('select', $event)"
      >
        <template #item="{ item }">
          <span :style="{ fontFamily: (item as EditorUIFontSettingItem).family }">{{ item.label }}</span>
        </template>
      </QuireCombobox>
    </template>
  </QuireField>
</template>
