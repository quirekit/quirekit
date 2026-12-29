<script setup lang="ts">
import { useMathPopupTarget } from '../popup';
import { computed, nextTick, ref, watch } from 'vue';
import { formulaGallery, formulaInsertion } from '../../gallery';
import type { MathMatrixEnvironment, MathTemplate } from '@quirekit/math';
import { QuireInput, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger, QuireSelect, QuireToolbarDisclosure } from '@quirekit/ui/vue';
import FormulaGrid from './grid.vue';
import MatrixPicker from './matrix.vue';
import { formulaGroups } from './catalog';
import type { TemplatePaletteProps } from './types';
import { moveFormulaChoice } from './navigation';
import { useMathUiText } from '../locale';
import './styles.css';
const props = defineProps<TemplatePaletteProps>();
defineSlots<{ /** Compact category artwork supplied by the shared toolbar. */ default?: () => unknown }>();
const emit = defineEmits<{ /** Complete admitted template. */ insert: [template: MathTemplate]; /** Literal admitted symbol. */ symbol: [text: string]; /** Owned chooser focus. */ openChange: [open: boolean]; /** Explicit dismissal restores the retained formula input. */ cancel: [] }>();
const text = useMathUiText();
const groups = computed(() => formulaGroups.map(item => ({ ...item, label: text.value.name(item) })));
const open = ref(false);
const query = ref('');
const group = ref<string>(props.initialGroup ?? 'basic');
const matrix = ref<MathMatrixEnvironment>();
const content = ref<HTMLElement>();
const active = ref(0);
const gallery = computed(() => formulaGallery(group.value, query.value, matrix.value, active.value));
watch(open, value => { emit('openChange', value); if (!value) { query.value = ''; matrix.value = undefined; } });
watch(group, () => { matrix.value = undefined; });
watch([query, group, matrix], () => { active.value = 0; });
/**
 * Keeps matrix configuration local until one complete template is accepted.
 * @param value - Admitted command identity.
 */
function choose(value: string): void {
  const action = formulaInsertion(value);
  if (!action || props.disabled) return;
  if (action.kind === 'matrix') { matrix.value = action.environment; query.value = ''; return; }
  open.value = false;
  if (action.kind === 'symbol') emit('symbol', action.text);
  else emit('insert', action.template);
}
/**
 * Inserts the configured matrix as one draft history step.
 * @param template - Complete validated rectangular template.
 */
function insertMatrix(template: MathTemplate): void { open.value = false; emit('insert', template); }
/**
 * Returns to the retained formula caret after Escape or outside dismissal.
 * @param value - Public overlay's next open state.
 */
function dismissed(value: boolean): void { if (!value) emit('cancel'); }
/**
 * Navigates visual search results while leaving category/value controls to public UI.
 * @param event - Keyboard event from the search input.
 */
function keydown(event: KeyboardEvent): void {
  if (gallery.value.configuring || props.disabled || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
  if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    active.value = moveFormulaChoice(Array.from(content.value?.querySelectorAll('.qk-math-choice') ?? []), active.value, event.key);
    void nextTick(() => content.value?.querySelectorAll('.qk-math-choice')[active.value]?.scrollIntoView({ block: 'nearest' }));
  } else if (event.key === 'Enter') { event.preventDefault(); const item = gallery.value.items[active.value]; if (item) choose(item.value); }
}
const popupTarget = useMathPopupTarget();
</script>
<template>
  <QuirePopoverRoot v-model:open="open" :restore-focus="false" placement="bottom-start" @update:open="dismissed">
    <QuirePopoverAnchor><span class="qk-math-gallery__anchor">
      <QuirePopoverTrigger as-child><QuireToolbarDisclosure v-model:expanded="open" :toggle-on-click="false" popup="dialog" :indicator="indicator !== false" :disabled="disabled" :label="label">
        <slot />
      </QuireToolbarDisclosure></QuirePopoverTrigger>
    </span></QuirePopoverAnchor>
    <QuirePopoverContent :portal-target="popupTarget()" width="min(480px, calc(100vw - 32px))" class="qk-math-gallery">
      <div ref="content" class="qk-math-gallery__body qk-layout-column">
      <div class="qk-math-gallery__header qk-layout-row">
        <QuireInput v-model="query" :aria-label="text.messages.searchTemplates" :placeholder="text.messages.searchTemplatesPlaceholder" size="sm" width="100%" @keydown="keydown" />
        <QuireSelect v-if="!query.trim()" v-model="group" :items="groups" :label="text.messages.category" :layer-offset="1" size="sm" width="152px" content-width="min(240px, calc(100vw - 32px))" />
        <span v-else class="qk-math-gallery__caption">{{ text.messages.allCategories }}</span>
      </div>
      <MatrixPicker v-if="matrix && gallery.configuring" :value="matrix" @insert="insertMatrix" @back="matrix = undefined" />
      <FormulaGrid v-else :items="gallery.items" :visible="open" :active="gallery.highlight" :disabled="disabled" :label="text.messages.gallery" @choose="choose" />
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
