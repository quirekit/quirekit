<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { formulaMatrix } from '../../gallery';
import type { MathTemplate } from '@quirekit/math';
import { QuireButton, QuireSelect } from '@quirekit/ui/vue';
import type { MatrixPickerProps } from './types';
import { createFormulaTemplatePreview } from './preview';
import { formulaDimensions as dimensions } from './catalog';
import FormulaSvg from '../rendering/svg.vue';
import { useMathUiText } from '../locale';
import './styles.css';
const props = defineProps<MatrixPickerProps>();
const emit = defineEmits<{ /** Complete matrix setup inserted as one history step. */ insert: [template: MathTemplate]; /** Returns to matrix shape choices without changing the formula. */ back: [] }>();
const text = useMathUiText();
const rows = ref('2');
const columns = ref('2');
const environment = computed(() => props.value);
watch(environment, () => { if (environment.value === 'cases') columns.value = '2'; });
const template = computed(() => formulaMatrix(environment.value, rows.value, columns.value));
const document = computed(() => createFormulaTemplatePreview(template.value));
</script>
<template>
  <div class="qk-math-matrix qk-layout-form">
    <div class="qk-math-matrix__settings qk-layout-row">
      <span>{{ text.name(template) }}</span>
      <label class="qk-math-matrix__dimension qk-layout-row">{{ text.messages.rows }}<QuireSelect v-model="rows" :items="dimensions" :label="text.messages.rowCount" :portalled="false" width="64px" size="sm" /></label>
      <label class="qk-math-matrix__dimension qk-layout-row">{{ text.messages.columns }}<QuireSelect v-model="columns" :items="dimensions" :label="text.messages.columnCount" :disabled="environment === 'cases'" :portalled="false" width="64px" size="sm" /></label>
    </div>
    <div class="qk-math-matrix__preview" :aria-label="text.messages.matrixPreview"><FormulaSvg :document="document" /></div>
    <div class="qk-math-matrix__actions qk-layout-row">
      <QuireButton size="sm" variant="text" @click="emit('back')">{{ text.messages.matrixBack }}</QuireButton>
      <QuireButton size="sm" variant="solid" @click="emit('insert', template)">{{ text.messages.matrixInsert }}</QuireButton>
    </div>
  </div>
</template>
