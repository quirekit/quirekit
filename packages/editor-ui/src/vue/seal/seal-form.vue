<script setup lang="ts">
import { computed, useId } from "vue";
import { QuireField, QuireInput, QuireInputNumber, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import { createEditorSealDraft, editorSealFields, updateEditorSealField } from "./draft";
import type { EditorSealDraft } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Current draft. */ modelValue: EditorSealDraft;
  /** Product language. */ locale: string;
  /** Extra attributes for the preset list popup, which renders outside the form. */ popupAttributes?: Record<string, unknown>;
}>();
const emit = defineEmits<{ "update:modelValue": [draft: EditorSealDraft] }>();
const id = useId();
const fields = computed(() => editorSealFields(props.modelValue, props.locale));
</script>

<template>
  <div class="qk-editor-seal-form qk-layout-panel">
    <div class="qk-editor-seal-form__preview" aria-hidden="true" v-html="fields.preview" />
    <div class="qk-editor-seal-form__fields qk-layout-stack">
      <QuireSelect width="100%" data-field="seal-preset" :content-props="{ lang: locale, ...popupAttributes }" :label="fields.presetLabel"
        :items="fields.presets" :model-value="modelValue.preset" @update:model-value="$event && emit('update:modelValue', createEditorSealDraft($event, modelValue))" />
      <p class="qk-editor-seal-form__note qk-layout-caption">{{ fields.basis }}</p>
      <template v-for="item in fields.text" :key="item.field">
        <label :for="id + item.field">{{ item.label }}</label>
        <QuireInput :id="id + item.field" width="100%" type="text" :data-field="'seal-' + item.field" :model-value="item.value"
          :placeholder="item.placeholder" :clearable="item.clearable" @update:model-value="emit('update:modelValue', updateEditorSealField(modelValue,item.field,$event ?? ''))" />
      </template>
      <div class="qk-editor-seal-form__row qk-layout-stack">
        <QuireField v-for="item in fields.dimensions" :key="item.field" :label="item.label" v-slot="{ controlProps }">
          <QuireInputNumber v-bind="{...controlProps,...fields.bounds}" :label="item.label" :data-field="'seal-' + item.field" size="sm"
            :model-value="item.value" @update:model-value="emit('update:modelValue', updateEditorSealField(modelValue,item.field,$event))" />
        </QuireField>
      </div>
      <span class="qk-editor-seal-form__caption" aria-hidden="true">{{ fields.borderLabel }}</span>
      <QuireSegmented equal size="sm" :label="fields.borderLabel" :items="fields.borders" :model-value="String(modelValue.design.border)"
        @update:model-value="$event && emit('update:modelValue', updateEditorSealField(modelValue,'border',$event))" />
    </div>
  </div>
</template>
