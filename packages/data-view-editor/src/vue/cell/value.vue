<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed, type PropType } from "vue";
import { QuireTag, QuireIcon } from "@quirekit/ui/vue";
import type { DataField, DataValue } from "@quirekit/data-view";
import { dataViewDisplayValue } from "../../controls/presentation";
import { optionColor } from "../../controls/presentation";
const t = useDataViewMessages();
const props = defineProps({field: {type: Object as PropType<DataField>, required: true}, value: {type: null as unknown as PropType<DataValue>, required: true}});
const options = computed(() => "options" in props.field ? props.field.options.filter(option => Array.isArray(props.value) ? props.value.includes(option.id) : props.value === option.id) : []);
</script>
<template>
  <span v-if="options.length" class="dv-cell-tags"><QuireTag v-for="option in options" :key="option.id" :color="optionColor(option)" size="sm" variant="soft">{{ option.label }}</QuireTag></span>
  <span v-else-if="field.type === 'boolean' && value !== null" class="dv-boolean"><QuireIcon :name="value ? 'check' : 'minus'" :size="16" /><span>{{ value ? t.yes : t.no }}</span></span>
  <span v-else :class="{'dv-cell-empty': value === null || value === '' || Array.isArray(value) && !value.length}">{{ dataViewDisplayValue(field, value, t.en) || t.empty }}</span>
</template>
