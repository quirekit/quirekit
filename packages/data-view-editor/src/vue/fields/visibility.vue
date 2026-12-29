<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed } from "vue";
import { QuireButton, QuireIconButton, QuireIcon, QuireCheckbox } from "@quirekit/ui/vue";
import type { DataSet, DataView } from "@quirekit/data-view";
import { changeViewField } from "../../controls/views";
import { fieldIcon } from "../../controls/presentation";
const t = useDataViewMessages();
/** View-local field order, independent of dataset schema order. */
interface Props {
  /** Complete source schema. */ readonly data: DataSet;
  /** Current visibility and order. */ readonly view: DataView;
  /** Disables mutations while preserving inspection. */ readonly readOnly: boolean;
  /** Source permission, independent from view editing. */ readonly canAdd?: boolean;
}
const props = withDefaults(defineProps<Props>(), {canAdd: true});
const emit = defineEmits<{change: [view: DataView]; add: []}>();
const fields = computed(() => [...props.view.visibleFieldIds.map(id => props.data.fields.find(field => field.id === id)!), ...props.data.fields.filter(field => !props.view.visibleFieldIds.includes(field.id))]);
/** @param id - Field. @param step - Visibility or move direction. */
function change(id: string, step: boolean | number): void {
  if (!props.readOnly) emit("change", changeViewField(props.view, id, step));
}
</script>
<template>
  <div class="dv-field-list" :aria-label="t.fieldVisibility">
    <div v-for="field in fields" :key="field.id" class="dv-field-row">
      <QuireCheckbox :label="t.show + field.name" :checked="view.visibleFieldIds.includes(field.id)" :disabled="readOnly" @update:checked="change(field.id, $event === true)"><span class="dv-field-heading"><QuireIcon :name="fieldIcon(field)" :size="16" />{{ field.name }}</span></QuireCheckbox>
      <span class="dv-spacer" />
      <template v-if="view.visibleFieldIds.includes(field.id)">
        <QuireIconButton :label="t.moveUp + field.name" variant="ghost" size="xs" :disabled="readOnly || view.visibleFieldIds.indexOf(field.id) === 0" @click="change(field.id, -1)"><QuireIcon name="moveUp" /></QuireIconButton>
        <QuireIconButton :label="t.moveDown + field.name" variant="ghost" size="xs" :disabled="readOnly || view.visibleFieldIds.indexOf(field.id) === view.visibleFieldIds.length - 1" @click="change(field.id, 1)"><QuireIcon name="moveDown" /></QuireIconButton>
      </template>
    </div>
    <QuireButton v-if="!readOnly && canAdd !== false" variant="ghost" class="dv-add-field" @click="emit('add')"><template #leading><QuireIcon name="plus" /></template>{{ t.addField }}</QuireButton>
  </div>
</template>
