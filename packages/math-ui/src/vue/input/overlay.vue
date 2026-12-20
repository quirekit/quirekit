<script setup lang="ts">
import type { FormulaOverlayProps } from './overlay-types';
import './styles.css';
defineProps<FormulaOverlayProps>();
</script>
<template>
  <div class="qk-math-overlay" aria-hidden="true">
    <span v-if="active" class="qk-math-overlay__slot" :style="active" :data-math-active-slot="slot" />
    <span v-for="(box, index) in selected" :key="index" class="qk-math-overlay__selection" :style="box" data-math-selected="true" />
    <span v-if="caret && !selected.length" :key="version" class="qk-math-input__caret" :class="{ 'is-composing': composing }" :style="caret" />
    <span v-if="preedit && caret" class="qk-math-input__preedit" :style="caret">{{ preedit }}</span>
  </div>
</template>
