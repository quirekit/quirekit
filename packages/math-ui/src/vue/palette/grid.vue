<script setup lang="ts">
import { computed } from 'vue';
import FormulaChoice from './choice.vue';
import { useMathUiText } from '../locale';
import type { FormulaGridProps } from './types';
import './styles.css';

const props = withDefaults(defineProps<FormulaGridProps>(), { visible: true });
const text = useMathUiText();
const emit = defineEmits<{ /** Activates the original template or literal symbol identity. */ choose: [value: string] }>();
const density = computed(() => {
  const groups = new Set(props.items.map(item => item.group));
  if ([...groups].every(group => group === 'greek' || group === 'symbols')) return 'symbols';
  if (groups.has('common')) return 'presets';
  if (groups.has('sequences')) return 'sequences';
  if (groups.has('matrix')) return 'matrix';
  if (groups.has('calculus') || groups.has('operators') || groups.has('functions')) return 'structured';
  return 'basic';
});
</script>

<template>
  <div class="qk-math-grid qk-layout-field" :data-density="density" role="group" :aria-label="label">
    <FormulaChoice v-for="(item, index) in items" :key="item.value" v-bind="item" :visible="visible" :compact="item.group === 'greek' || item.group === 'symbols'" :current="index === active" :disabled="disabled" @choose="emit('choose', item.value)" />
    <span v-if="!items.length" class="qk-math-grid__empty">{{ text.messages.noMatch }}</span>
  </div>
</template>
