<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { v4 as uuidv4 } from "uuid";
import { computed, ref, useId } from "vue";
import { QuireButton, QuireIconButton, QuireIcon, QuireInput, QuireSelect, QuireField, QuireTag, QuireTaskPanel } from "@quirekit/ui/vue";
import type { DataField, DataOperation, DataOptionColor } from "@quirekit/data-view";
import { dataFieldOperation, dataFieldTypes } from "../../controls/table/fields";
import { optionColor, dataViewOptionColors } from "../../controls/presentation";
import type { FieldEditorProps } from "./types";
const t = useDataViewMessages();
const props = defineProps<FieldEditorProps>();
const emit = defineEmits<{apply: [operations: readonly DataOperation[]]; close: []; released: []}>();
const formId = `field-form-${useId()}`, nameError = ref("");
const name = ref(props.field?.name ?? ""), type = ref<DataField["type"]>(props.field?.type ?? "text");
const options = ref(props.field && "options" in props.field ? props.field.options.map(option => ({...option})) : []);
const types = computed(() => dataFieldTypes(t.value.en));
/** Adds an option with identity independent of its label. */
function addOption(): void { options.value.push({id: uuidv4(), label: t.value.newOption}); }
/** @param element - Public shell mount notification; only a completed exit releases the source. */
function contentChanged(element: HTMLElement | null): void { if (!element && !props.open) emit("released"); }
/** Proposes a schema without implicit conversion or data deletion. */
function save(): void {
  if (props.busy) return;
  nameError.value = name.value.trim() ? "" : t.value.missingName;
  if (nameError.value) return;
  emit("apply", [dataFieldOperation(props.field,props.field?.id ?? uuidv4(),name.value,type.value,options.value)]);
}
</script>
<template>
  <QuireTaskPanel :open="open" :title="field ? t.editField : t.addField" :anchor-el="anchorEl" :final-focus-el="finalFocusEl" :busy="busy" :width="360" max-height="min(76dvh, 640px)" @update:open="!$event && emit('close')" @content-element-change="contentChanged">
    <form :id="formId" class="dv-fields" @submit.prevent="save">
      <QuireField :label="t.fieldName" required width="100%" :invalid="!!nameError" :error-text="nameError"><template #default="{controlProps}"><QuireInput v-bind="controlProps" v-model="name" :placeholder="t.fieldPlaceholder" width="100%" :read-only="busy" :maxlength="100" @update:model-value="nameError = ''" /></template></QuireField>
      <QuireField :label="t.fieldType" width="100%"><QuireSelect :model-value="type" :items="types" :label="t.fieldType" width="100%" :layer-offset="1" :disabled="busy || field?.id === data.primaryFieldId" @value-change="$event && (type = $event as DataField['type'])" /></QuireField>
      <div v-if="type === 'singleSelect' || type === 'multiSelect'" class="dv-options">
        <div v-for="(option, index) in options" :key="option.id" class="dv-option">
          <QuireInput v-model="option.label" :aria-label="t.option + (index + 1)" :placeholder="t.optionPlaceholder" width="100%" required :read-only="busy" />
          <QuireIconButton :label="t.removeOption + (index + 1)" variant="outline" :disabled="busy" @click="options.splice(index, 1)"><QuireIcon name="trash" /></QuireIconButton>
          <div class="dv-option-meta"><QuireSelect :label="t.option + (index + 1) + t.optionColor" :model-value="optionColor(option)" :items="dataViewOptionColors(t.en)" width="110px" :layer-offset="1" :disabled="busy" @value-change="$event && (option.color = $event as DataOptionColor)" /><QuireTag :color="optionColor(option)" variant="soft">{{ option.label || t.label }}</QuireTag></div>
        </div>
        <QuireButton variant="outline" :disabled="busy" @click="addOption">{{ t.addOption }}</QuireButton>
      </div>
      <p v-if="error" class="dv-field-error" role="alert">{{ error }}</p>
      <small>{{ field ? t.typeHint : t.createHint }}</small>
    </form>
    <template #footer><div class="dv-field-footer">
      <QuireButton v-if="field && field.id !== data.primaryFieldId" variant="outline" color="danger" :disabled="busy" @click="emit('apply', [{type: 'delete-field', fieldId: field.id}])">{{ t.deleteField }}</QuireButton>
      <span class="dv-spacer" /><QuireButton variant="outline" :disabled="busy" @click="emit('close')">{{ t.cancel }}</QuireButton>
      <QuireButton :form="formId" type="submit" variant="solid" color="primary" :disabled="busy" :busy="busy">{{ field ? t.saveField : t.createField }}</QuireButton>
    </div></template>
  </QuireTaskPanel>
</template>
