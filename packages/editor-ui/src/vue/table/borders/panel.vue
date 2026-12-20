<script setup lang="ts">
import { QuireColorPicker, QuireField, QuireIcon, QuireIconButton, QuireInputNumber, QuireSelect, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import type { EditorUITableBorderPanelProps } from "./types";
import "./panel.css";
defineProps<EditorUITableBorderPanelProps>();
const emit = defineEmits<{ select: [value: string]; style: [value: string | number]; width: [value: string]; flushWidth: []; color: [value: string | null] }>();
</script>
<template>
  <div class="qk-editor-ui-table-borders qk-layout-field" data-table-borders>
    <div class="qk-editor-ui-table-border-grid qk-layout-field-tight" role="group" :aria-label="label">
      <QuireTooltipRoot v-for="item in items" :key="item.value">
        <QuireTooltipTrigger as-child>
          <QuireIconButton :label="item.label" :disabled="item.disabled || widthInvalid" @click="emit('select', item.value)"><QuireIcon :name="item.icon" /></QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent :content="item.disabled && item.reason ? `${item.label}：${item.reason}` : item.label" />
      </QuireTooltipRoot>
    </div>
    <span class="qk-editor-ui-table-border-heading">{{ labels.heading }}</span>
    <div class="qk-editor-ui-table-border-pen qk-layout-field">
      <QuireField :label="labels.style" width="100%"><template #default="{ controlProps }">
        <QuireSelect v-bind="controlProps" :label="labels.styleControl" :items="styles" :model-value="styleValue" :disabled="styleDisabled" width="100%" :portalled="false"
          @update:model-value="$event != null && emit('style', $event)" />
      </template></QuireField>
      <QuireField :label="labels.points" :invalid="widthInvalid" :error-text="labels.widthError" width="100%"><template #default="{ controlProps }">
        <QuireInputNumber v-bind="controlProps" :label="labels.width" :model-value="widthValue" width="100%" :min="0.25" :max="12" :step="0.25" :clamp-value-on-blur="false" :disabled="widthDisabled"
          @update:model-value="emit('width', $event)" @focus-change="!$event.focused && emit('flushWidth')" @keydown.enter="emit('flushWidth')" />
      </template></QuireField>
      <QuireField :label="labels.color" width="100%">
        <QuireColorPicker :label="labels.colorControl" :model-value="colorValue" :reset-active="colorResetActive" :show-alpha="false" v-bind="portalTarget ? { portalTarget } : {}"
          :content-attributes="contentAttributes ?? {}" :disabled="colorDisabled" :reset-label="labels.colorReset"
          @update:model-value="emit('color', $event)" @commit="emit('color', $event)" @reset="emit('color', null)" />
      </QuireField>
    </div>
    <p class="qk-editor-ui-table-border-hint qk-layout-caption">{{ labels.hint }}</p>
  </div>
</template>
