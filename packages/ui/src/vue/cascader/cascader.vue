<script setup lang="ts">
import { computed, ref, watch, type ComponentPublicInstance } from 'vue';
import type { QuireKitCascaderProps } from '../../components/cascader/types';
import type { HierarchyPickerEmits } from '../hierarchy-picker/types';
import { cascaderLevels } from '../../components/cascader/levels';
import { searchHierarchy } from '../../components/hierarchy-picker/data';
import { useHierarchyPicker } from '../hierarchy-picker/use-picker';
import { useAdaptivePresentation } from '../shared/task/presentation/use-adaptive-presentation';
import PickerField from '../hierarchy-picker/field.vue';
import QuireListbox from '../listbox/listbox.vue';
import CascaderPanels from './panels.vue';
import { useQuireKitMessages } from '../locale-provider/context';

const props = withDefaults(defineProps<QuireKitCascaderProps>(), { open: undefined, searchable: true, clearable: true, portalled: true, expandTrigger: 'hover' });
const emit = defineEmits<HierarchyPickerEmits>();
const text = useQuireKitMessages('hierarchyPicker');
const { value, nodes, entries, open, query, setOpen, commit, reset } = useHierarchyPicker(props,
  next => { emit('update:modelValue', next); emit('valueChange', next); },
  next => { emit('update:open', next); emit('openChange', next); });
const browsing = ref<string[]>([]);
const field = ref<ComponentPublicInstance>();
// Phones have no room for adjacent columns and show one level at a time.
const { candidate } = useAdaptivePresentation(computed(() => field.value?.$el as HTMLElement | undefined), () => 'auto');
const single = computed(() => candidate.value === 'bottom');
const levels = computed(() => cascaderLevels(nodes.value, browsing.value));
const display = computed(() => value.value.map(id => entries.value.find(entry => entry.node.id === id)?.node.label ?? id).join(' / '));
const results = computed(() => searchHierarchy(entries.value.filter(entry => entry.leaf), query.value)
  .map(entry => ({ value: entry.node.id, label: entry.text, disabled: entry.node.disabled === true })));
watch([open, value], () => { if (open.value) browsing.value = [...value.value]; }, { immediate: true });
/** @param id - Terminal candidate selected through browsing or path search. */
function choose(id: string): void {
  const entry = entries.value.find(entry => entry.node.id === id);
  if (!entry?.leaf || entry.node.disabled) return;
  commit(entry.path.map(node => node.id));
  setOpen(false);
}
</script>

<template>
  <PickerField ref="field" v-bind="props" :value="value" :display="display" :open="open" :query="query" :columns="!single"
    @update:query="query = $event" @update:open="setOpen" @clear="commit([])" @reset="reset">
    <div v-if="query.trim()" class="qk-cascader__results" :style="{ '--qk-cascader-levels': levels.length }">
      <QuireListbox :label="text.searchResults(label)" hide-label :items="results" :model-value="value.slice(-1)"
        @select="choose"><template #empty>{{ text.noMatches }}</template></QuireListbox>
    </div>
    <CascaderPanels v-else-if="open" v-model="browsing" :nodes="nodes" :levels="levels" :label="label" :single="single"
      :selected="value.at(-1)" :expand-trigger="expandTrigger" @choose="choose" />
  </PickerField>
</template>
