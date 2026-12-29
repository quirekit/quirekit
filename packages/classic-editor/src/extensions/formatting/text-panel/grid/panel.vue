<script setup lang="ts">
import { QuireButton, QuireCheckbox, QuireInspectorSection, QuireSpace } from "@quirekit/ui/vue";
import { computed } from "vue";
import { classicTextGridLabels } from "./copy";
import type { ClassicEditorLocale } from "@classic/types";

const props = defineProps<{
  /** Active product language. */ locale: ClassicEditorLocale;
  /** Effective selection value; undefined means mixed. */ checked: boolean | undefined;
  /** Whether the complete selection accepts formatting. */ disabled: boolean;
  /** Whether any direct override can be removed. */ canRestore: boolean;
}>();
const emit = defineEmits<{ /** A nullable direct character policy. */ change: [value: boolean | null] }>();
const labels = computed(() => classicTextGridLabels(props.locale));
</script>
<template>
  <QuireInspectorSection :title="labels.title">
    <QuireSpace orientation="vertical" gap="inline" block>
      <QuireCheckbox :label="labels.label"
        :description="labels.description"
        :checked="checked === undefined ? 'indeterminate' : checked" :disabled="disabled"
        @update:checked="emit('change', $event === true)" />
      <QuireButton size="sm" variant="ghost" :disabled="disabled || !canRestore" @click="emit('change', null)">
        {{ labels.restore }}
      </QuireButton>
    </QuireSpace>
  </QuireInspectorSection>
</template>
