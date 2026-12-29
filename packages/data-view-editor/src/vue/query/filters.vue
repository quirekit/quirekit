<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed, ref, watch } from "vue";
import { QuireButton, QuireInput, QuireSelect, QuireDateInput, QuireIcon } from "@quirekit/ui/vue";
import type { DataSet, DataView } from "@quirekit/data-view";
import { appendViewFilter, filterOperators } from "../../controls/filters";
const t = useDataViewMessages();
/** Builds one complete typed predicate before publishing to the document. */
interface Props {
  /** Canonical schema. */ readonly data: DataSet;
  /** Current complete view. */ readonly view: DataView;
  /** Permission and busy boundary. */ readonly readOnly: boolean;
}
const props = defineProps<Props>();
const emit = defineEmits<{change: [view: DataView]}>();
const fieldId = ref(props.data.primaryFieldId), op = ref("contains"), value = ref(""), error = ref("");
const field = computed(() => props.data.fields.find(field => field.id === fieldId.value) ?? props.data.fields[0]!);
const operators = computed(() => filterOperators(field.value, t.value.en));
const fields = computed(() => props.data.fields.map(field => ({value: field.id, label: field.name})));
const choices = computed(() => "options" in field.value ? field.value.options.map(option => ({value: option.id, label: option.label})) : [{value: "true", label: t.value.yes}, {value: "false", label: t.value.no}]);
watch(() => field.value.id, () => { op.value = operators.value[0]!.value; value.value = ""; error.value = ""; });
/** Validates input without converting blank numeric text into zero. */
function add(): void {
  if (props.readOnly) return;
  error.value = "";
  const next = appendViewFilter(props.view, field.value, op.value, value.value, t.value.en);
  if (typeof next === "string") error.value = next;
  else emit("change", next);
}
</script>
<template>
  <form class="dv-filter-form" @submit.prevent="add">
    <strong>{{ t.matchAll }}</strong>
    <QuireSelect v-model="fieldId" :label="t.filterField" :items="fields" :disabled="readOnly" :layer-offset="1" width="100%" />
    <QuireSelect v-model="op" :label="t.condition" :items="operators" :disabled="readOnly" :layer-offset="1" width="100%" />
    <template v-if="op !== 'isEmpty' && op !== 'isNotEmpty'">
      <QuireSelect v-if="'options' in field || field.type === 'boolean'" v-model="value" :label="t.filterValue" :items="choices" :disabled="readOnly" :layer-offset="1" width="100%" />
      <QuireDateInput v-else-if="field.type === 'date'" :label="t.filterValue" :model-value="value || null" :disabled="readOnly" @update:model-value="value = $event ?? ''" />
      <QuireInput v-else v-model="value" :aria-label="t.filterValue" :placeholder="field.type === 'datetime' ? '2026-10-18T09:00:00+08:00' : t.filterPlaceholder" :disabled="readOnly" width="100%" />
    </template>
    <p v-if="error" class="dv-error" role="alert">{{ error }}</p>
    <QuireButton type="submit" variant="soft" color="primary" :disabled="readOnly"><template #leading><QuireIcon name="plus" /></template>{{ t.addCondition }}</QuireButton>
  </form>
</template>
