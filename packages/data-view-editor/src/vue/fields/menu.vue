<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed, shallowRef } from "vue";
import { QuireMenu, QuireButton, QuireIcon } from "@quirekit/ui/vue";
import type { QuireKitControlSize } from "@quirekit/ui";
import type { DataField, DataTableView } from "@quirekit/data-view";
import { dataFieldMenu, changeDataColumn } from "../../controls/table/fields";
import { fieldIcon } from "../../controls/presentation";
const t = useDataViewMessages();
/** Header commands operate on the current view or explicitly open schema editing. */
interface Props {
  /** Current schema. */ readonly field: DataField;
  /** Current table settings. */ readonly view: DataTableView;
  /** Authoring permission. */ readonly readOnly: boolean;
  /** Host commit pending. */ readonly busy?: boolean;
  /** Whether the underlying schema is editable. */ readonly canEdit?: boolean;
  /** Shared header and cell control size. */ readonly size?: QuireKitControlSize;
}
const props = withDefaults(defineProps<Props>(), {canEdit: true, size: "sm"});
const emit = defineEmits<{edit: [id: string, trigger: HTMLElement]; change: [view: DataTableView]}>();
const root = shallowRef<HTMLElement | null>(null);
const sort = computed(() => props.view.query.sort.find(item => item.fieldId === props.field.id));
const items = computed(() => dataFieldMenu(props.field,props.view,props.canEdit,t.value.en));
/** @param value - Header action or compatible summary kind. */
function select(value: string): void {
  if (props.readOnly || props.busy) return;
  if (value === "edit") {
    const trigger = root.value?.querySelector<HTMLElement>("[data-dv-field-entry]");
    if (props.canEdit && trigger) emit("edit", props.field.id, trigger);
    return;
  }
  emit("change",changeDataColumn(props.view,props.field.id,value));
}
</script>
<template>
  <span ref="root" class="dv-field-entry">
  <span v-if="readOnly" class="dv-field-heading dv-field-static"><QuireIcon :name="fieldIcon(field)" :size="16" />{{ field.name }}</span>
  <QuireMenu v-else :items="items" :aria-label="t.fieldMenu + field.name" @select="select">
    <template #trigger>
      <QuireButton data-dv-field-entry variant="ghost" :size="size" :disabled="busy" class="dv-field-trigger" :aria-label="t.fieldMenu + field.name">
        <template #leading><QuireIcon :name="fieldIcon(field)" /></template>
        <span class="dv-field-name">{{ field.name }}</span>
        <template #trailing><QuireIcon :name="sort ? sort.direction === 'asc' ? 'arrowUp' : 'arrowDown' : 'chevronDown'" /></template>
      </QuireButton>
    </template>
  </QuireMenu>
  </span>
</template>
