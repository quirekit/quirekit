<script setup lang="ts">
import { QuireColorPicker, QuireField, QuireIcon, QuireIconButton, QuireInputNumber, QuireSelect, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import type { EditorUITableBorderPanelProps } from "./types";
defineProps<EditorUITableBorderPanelProps>();
const emit = defineEmits<{ select: [value: string]; style: [value: string | number]; width: [value: string]; flushWidth: []; color: [value: string | null] }>();
</script>
<template>
  <div class="qk-editor-ui-table-borders" data-table-borders>
    <div class="qk-editor-ui-table-border-grid" role="group" :aria-label="label">
      <QuireTooltipRoot v-for="item in items" :key="item.value">
        <QuireTooltipTrigger as-child>
          <QuireIconButton :label="item.label" :disabled="item.disabled || widthInvalid" @click="emit('select', item.value)"><QuireIcon :name="item.icon" /></QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent :content="item.disabled && item.reason ? `${item.label}：${item.reason}` : item.label" />
      </QuireTooltipRoot>
    </div>
    <span class="qk-editor-ui-table-border-heading">{{ labels.heading }}</span>
    <div class="qk-editor-ui-table-border-pen">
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
    <p class="qk-editor-ui-table-border-hint">{{ labels.hint }}</p>
  </div>
</template>
<style>
.qk-editor-ui-table-borders { display: grid; box-sizing: border-box; width: 264px; max-width: calc(100vw - 32px); gap: var(--qk-space-inline); padding: var(--qk-space-surface-compact); }
.qk-editor-ui-table-border-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); justify-items: center; gap: var(--qk-space-inline-tight); }
.qk-editor-ui-table-border-pen { display: grid; grid-template-columns: minmax(0, 1fr) 84px 32px; align-items: start; gap: var(--qk-space-inline); }
.qk-editor-ui-table-border-heading { font-weight: 600; }
.qk-editor-ui-table-border-hint { margin: 0; color: var(--qk-color-text-secondary); font-size: 12px; line-height: 1.5; }
</style>
