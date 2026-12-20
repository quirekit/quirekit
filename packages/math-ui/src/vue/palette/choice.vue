<script setup lang="ts">
import { QuireButton, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from '@quirekit/ui/vue';
import type { FormulaChoiceProps } from './types';
import FormulaSvg from '../rendering/svg.vue';
import { useMathUiText } from '../locale';
import './styles.css';
defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<FormulaChoiceProps>(), { visible: true });
const text = useMathUiText();
const emit = defineEmits<{ /** Inserts this visual command. */ choose: [] }>();
</script>
<template>
  <QuireTooltipRoot>
    <QuireTooltipTrigger as-child>
      <QuireButton size="sm" variant="ghost" :aria-label="text.name(props)" :disabled="disabled" class="qk-math-choice" :class="{ 'is-current': current, 'is-wide': wide, 'is-compact': compact }" @mousedown.prevent @click="emit('choose')">
        <FormulaSvg class="qk-math-choice__preview" aria-hidden="true" :document="props.document" :visible="props.visible" />
      </QuireButton>
    </QuireTooltipTrigger>
    <QuireTooltipContent :content="text.name(props)" />
  </QuireTooltipRoot>
</template>
