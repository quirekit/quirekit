<script setup lang="ts">
import { QuireIconButton } from "@quirekit/ui/vue";
import type { EditorSymbolGroup } from "../../formatting/symbols";
import "./picker.css";

defineProps<{
  /** Accessible dialog name. */ label: string;
  /** Product language choosing group labels. */ locale: "zh-CN" | "en";
  /** Ordered symbol groups. */ groups: readonly EditorSymbolGroup[];
  /** Whether insertion is unavailable. */ disabled?: boolean;
  /** Failure shown under the groups. */ error?: string;
}>();
const emit = defineEmits<{ /** Chosen Unicode string. */ select: [value: string]; /** Escape pressed. */ close: [] }>();
</script>

<template>
  <section class="qk-editor-symbol-picker qk-layout-stack" role="dialog" :aria-label="label" @keydown.esc.stop.prevent="emit('close')">
    <div v-for="group in groups" :key="group.id" class="qk-editor-symbol-group qk-layout-field-tight">
      <h3>{{ group.label[locale] }}</h3>
      <div class="qk-editor-symbol-grid">
        <QuireIconButton v-for="value in group.symbols" :key="value" class="qk-editor-symbol-cell" :disabled="disabled" :label="value"
          @pointerdown.prevent @click="emit('select', value)"><span class="qk-editor-symbol-glyph">{{ value }}</span></QuireIconButton>
      </div>
    </div>
    <p v-if="error" class="qk-editor-symbol-picker-error" role="alert">{{ error }}</p>
  </section>
</template>
