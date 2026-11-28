<script setup lang="ts">
import type { EditorSymbolGroup } from "../../formatting/symbols";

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
  <section class="qk-editor-symbol-picker" role="dialog" :aria-label="label" @keydown.esc.stop.prevent="emit('close')">
    <div v-for="group in groups" :key="group.id" class="qk-editor-symbol-group">
      <h3>{{ group.label[locale] }}</h3>
      <div class="qk-editor-symbol-grid">
        <button v-for="value in group.symbols" :key="value" type="button" class="qk-editor-symbol-cell" :disabled="disabled" :aria-label="value"
          @pointerdown.prevent @click="emit('select', value)">{{ value }}</button>
      </div>
    </div>
    <p v-if="error" class="qk-editor-symbol-picker-error" role="alert">{{ error }}</p>
  </section>
</template>

<style>
/* Same picker as Classic's Insert-tab symbol gallery: borderless glyphs in a ten-column grid that scrolls inside the popup. */
.qk-editor-symbol-picker { display: grid; gap: 8px; width: 320px; max-height: min(440px, 60vh); overflow-y: auto; padding-right: 4px;
  color: var(--qk-color-text-primary); font: 12px/1.4 var(--qk-type-compact-font-family); }
.qk-editor-symbol-group { display: grid; gap: 4px; }
.qk-editor-symbol-group h3 { margin: 0 0 0 2px; color: var(--qk-color-text-tertiary); font: 12px/1.4 var(--qk-type-compact-font-family); }
.qk-editor-symbol-grid { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 2px; }
.qk-editor-symbol-cell { display: inline-flex; align-items: center; justify-content: center; height: 30px; padding: 0;
  color: var(--qk-color-text-primary); background: transparent; border: 0; border-radius: 4px; cursor: pointer; font: 16px/1 var(--qk-type-compact-font-family); }
.qk-editor-symbol-cell:hover { background-color: var(--qk-color-surface-hover); }
.qk-editor-symbol-cell:active { background-color: var(--qk-color-surface-pressed); }
.qk-editor-symbol-cell:focus-visible { outline: var(--qk-border-width-focus) solid var(--qk-color-border-focus); outline-offset: -1px; background-color: var(--qk-color-surface-hover); }
.qk-editor-symbol-cell:disabled { cursor: not-allowed; opacity: .55; }
.qk-editor-symbol-picker-error { margin: 0; color: var(--qk-color-danger-foreground); }
</style>
