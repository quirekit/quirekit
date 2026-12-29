<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed, ref, shallowRef } from "vue";
import { QuireButton, QuireIcon, QuireActionMenu, QuireTaskPanel, QuireSelect } from "@quirekit/ui/vue";
import type { DataSet, DataView } from "@quirekit/data-view";
import { sortDataView, viewSortActions } from "../../controls/views";
import Filters from "./filters.vue";
import Visibility from "../fields/visibility.vue";
import Appearance from "../controls/appearance.vue";
const t = useDataViewMessages();
/** Compact view configuration shared by inline and modal workspaces. */
interface Props {
  /** Constrain nested operations to one panel on narrow hosts. */ readonly compact?: boolean;
  /** Complete source schema. */ readonly data: DataSet;
  /** Current authored projection. */ readonly view: DataView;
  /** Permission and busy boundary. */ readonly readOnly: boolean;
  /** Independent record/schema permission for external snapshots. */ readonly canEditFields?: boolean;
}
const props = withDefaults(defineProps<Props>(), {canEditFields: true});
const emit = defineEmits<{change: [view: DataView]; field: [id: string, trigger: HTMLElement]}>();
const fieldsOpen = ref(false);
const root = shallowRef<HTMLElement | null>(null);
const groups = computed(() => props.data.fields.filter(field => field.type === "singleSelect").map(field => ({value: field.id, label: field.name})));
const sorts = computed(() => viewSortActions(props.data, props.view, t.value.en));
/** @param value - One-column sort or an explicit reset. */
function sort(value: string): void {
  if (!props.readOnly) emit("change", sortDataView(props.view, value));
}
/** Opens schema editing after closing its navigation popover. */
function addField(): void {
  if (props.readOnly || !props.canEditFields) return;
  const trigger = root.value?.querySelector<HTMLElement>("[data-dv-fields-trigger]");
  fieldsOpen.value = false;
  if (trigger) emit("field", "", trigger);
}
/** @param id - New grouping field; collapse references belong to the previous field. */
function group(id: string | undefined): void {
  if (id && !props.readOnly && props.view.type === "board") emit("change", {...props.view, groupBy: id, collapsedGroups: []});
}
</script>
<template>
  <div ref="root" class="dv-view-tools">
    <QuireTaskPanel :title="t.filter" :width="280" :presentation="compact ? 'bottom' : 'auto'">
      <template #trigger><QuireButton data-dv-filter-trigger variant="ghost" :color="view.query.filter ? 'primary' : 'neutral'"><template #leading><QuireIcon name="filter" /></template>{{ t.filter }}</QuireButton></template>
      <Filters :data="data" :view="view" :read-only="readOnly" @change="emit('change', $event)" />
    </QuireTaskPanel>
    <QuireActionMenu :actions="sorts" :title="t.sortBy" :presentation="compact ? 'bottom' : 'auto'" @action="sort($event.value)"><template #trigger><QuireButton variant="ghost" :color="view.query.sort.length ? 'primary' : 'neutral'" :disabled="readOnly"><template #leading><QuireIcon name="arrowUpDown" /></template>{{ t.sort }}<template v-if="view.query.sort.length" #trailing><span class="dv-count">{{ view.query.sort.length }}</span></template></QuireButton></template></QuireActionMenu>
    <QuireTaskPanel :title="t.fields" :width="320" :presentation="compact ? 'bottom' : 'auto'" v-model:open="fieldsOpen">
      <template #trigger><QuireButton data-dv-fields-trigger variant="ghost"><template #leading><QuireIcon name="columns" /></template>{{ t.fields }}</QuireButton></template>
      <Visibility :data="data" :view="view" :read-only="readOnly" :can-add="canEditFields !== false" @change="emit('change', $event)" @add="addField" />
    </QuireTaskPanel>
    <Appearance :view="view" :read-only="readOnly" @change="emit('change', $event)" />
    <QuireTaskPanel :title="t.groupCards" :width="240" :presentation="compact ? 'bottom' : 'auto'" v-if="view.type === 'board'">
      <template #trigger><QuireButton variant="ghost">{{ t.group }}</QuireButton></template>
      <QuireSelect :label="t.groupBy" :model-value="view.groupBy" :items="groups" :disabled="readOnly" :layer-offset="1" width="100%" @value-change="group" />
    </QuireTaskPanel>
  </div>
</template>
