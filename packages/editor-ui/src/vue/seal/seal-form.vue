<script setup lang="ts">
import { computed, useId } from "vue";
import { QuireField, QuireInput, QuireInputNumber, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import { findSealPreset, layoutSeal, sealArtworkToSvg, sealPresets, type SealDesign } from "@quirekit/seal";
import { createEditorSealDraft } from "./draft";
import type { EditorSealDraft } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Current draft. */ modelValue: EditorSealDraft;
  /** Product language. */ locale: string;
  /** Extra attributes for the preset list popup, which renders outside the form. */ popupAttributes?: Record<string, unknown>;
}>();
const emit = defineEmits<{ "update:modelValue": [draft: EditorSealDraft] }>();
const zh = computed(() => props.locale === "zh-CN");
const nameId = useId(), lineId = useId(), centreId = useId(), codeId = useId();
const design = computed(() => props.modelValue.design);
const presets = computed(() => sealPresets.map(preset => ({ value: preset.id, label: preset.label })));
const basis = computed(() => findSealPreset(props.modelValue.preset)?.basis ?? "");
const widthLabel = computed(() => design.value.shape === "circle" ? (zh.value ? "直径（毫米）" : "Diameter (mm)") : (zh.value ? "宽（毫米）" : "Width (mm)"));
const borders = [{ value: "1", label: "1.0" }, { value: "1.2", label: "1.2" }];
/** Preview of the current design; invalid sizes show nothing until corrected. */
const preview = computed(() => { try { return sealArtworkToSvg(layoutSeal(design.value)); } catch { return ""; } });

/** @param patch - Changed design fields. */
function update(patch: Partial<SealDesign>): void {
  emit("update:modelValue", { ...props.modelValue, design: { ...design.value, ...patch } });
}

/** @param value - Typed millimetres. @param field - Dimension. Keeps circles round. */
function size(value: string, field: "width" | "height"): void {
  const millimetres = Number(value);
  if (!(millimetres > 0)) return;
  update(design.value.shape === "circle" ? { width: millimetres, height: millimetres } : { [field]: millimetres });
}

/** @param text - Line text. Empty text removes the line. */
function line(text: string): void {
  const [first, ...rest] = design.value.lines ?? [];
  const { lines: _lines, ...without } = design.value;
  emit("update:modelValue", { ...props.modelValue, design: text ? { ...without, lines: [{ ...first, text }, ...rest] } : without });
}

/** @param text - Seal code. Empty text removes it. */
function code(text: string): void {
  const { code: _code, ...without } = design.value;
  emit("update:modelValue", { ...props.modelValue, design: text ? { ...without, code: text } : without });
}
</script>

<template>
  <div class="qk-editor-seal-form qk-layout-panel">
    <div class="qk-editor-seal-form__preview" aria-hidden="true" v-html="preview" />
    <div class="qk-editor-seal-form__fields qk-layout-stack">
      <QuireSelect width="100%" data-field="seal-preset" :content-props="{ lang: locale, ...popupAttributes }" :label="zh ? '印章类型' : 'Seal type'"
        :items="presets" :model-value="modelValue.preset" @update:model-value="$event && emit('update:modelValue', createEditorSealDraft($event, modelValue))" />
      <p class="qk-editor-seal-form__note qk-layout-caption">{{ zh ? "依据" : "Basis" }}：{{ basis }}</p>
      <label :for="nameId">{{ design.shape === "square" ? (zh ? "姓名" : "Name") : (zh ? "单位名称" : "Organization name") }}</label>
      <QuireInput :id="nameId" width="100%" type="text" data-field="seal-name" :model-value="design.name.text"
        @update:model-value="update({ name: { ...design.name, text: $event ?? '' } })" />
      <template v-if="design.shape !== 'square'">
        <label :for="lineId">{{ zh ? "横排文字" : "Horizontal text" }}</label>
        <QuireInput :id="lineId" width="100%" type="text" data-field="seal-line" clearable :placeholder="zh ? '如“合同专用章”，可留空' : 'Optional'"
          :model-value="design.lines?.[0]?.text ?? ''" @update:model-value="line($event ?? '')" />
        <template v-if="design.centre?.kind === 'text'">
          <label :for="centreId">{{ zh ? "中心文字" : "Centre text" }}</label>
          <QuireInput :id="centreId" width="100%" type="text" data-field="seal-centre" :model-value="design.centre.text"
            @update:model-value="update({ centre: { kind: 'text', text: $event ?? '' } })" />
        </template>
        <label :for="codeId">{{ zh ? "印章编码" : "Seal code" }}</label>
        <QuireInput :id="codeId" width="100%" type="text" data-field="seal-code" clearable :placeholder="zh ? '可留空' : 'Optional'"
          :model-value="design.code ?? ''" @update:model-value="code($event ?? '')" />
      </template>
      <div class="qk-editor-seal-form__row qk-layout-stack">
        <QuireField :label="widthLabel">
          <template #default="{ controlProps }">
            <QuireInputNumber v-bind="controlProps" :label="widthLabel" data-field="seal-width" size="sm" :min="10" :max="80" :step="0.5"
              :model-value="String(design.width)" @update:model-value="size($event, 'width')" />
          </template>
        </QuireField>
        <QuireField v-if="design.shape !== 'circle'" :label="zh ? '高（毫米）' : 'Height (mm)'">
          <template #default="{ controlProps }">
            <QuireInputNumber v-bind="controlProps" :label="zh ? '高（毫米）' : 'Height (mm)'" data-field="seal-height" size="sm" :min="10" :max="80"
              :step="0.5" :model-value="String(design.height)" @update:model-value="size($event, 'height')" />
          </template>
        </QuireField>
      </div>
      <span class="qk-editor-seal-form__caption" aria-hidden="true">{{ zh ? "边框（毫米）" : "Border (mm)" }}</span>
      <QuireSegmented equal size="sm" :label="zh ? '边框（毫米）' : 'Border (mm)'" :items="borders" :model-value="String(design.border)"
        @update:model-value="$event && update({ border: Number($event) })" />
    </div>
  </div>
</template>
