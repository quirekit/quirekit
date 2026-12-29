<script setup lang="ts">
import { useFlowMessages } from "./messages";
import { computed, nextTick, ref, shallowRef, useTemplateRef } from "vue";
import { QuireButton, QuireCollapsible, QuireIcon, QuireIconButton, QuireInput, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import type { FlowchartShape } from "@quirekit/flowchart";
import { createFlowPalette, flowGroupOpen, queryFlowPalette, toggleFlowGroup } from "../ui/palette/session";
import { flowPaletteGroups, readFlowPaletteFold, saveFlowPaletteFold } from "../ui/workspace";

const { t, locale } = useFlowMessages();
defineProps<{ disabled: boolean; compact?: boolean }>();
const emit = defineEmits<{ insert: [shape: FlowchartShape]; drag: [shape: FlowchartShape, event: PointerEvent] }>();
const palette = shallowRef(createFlowPalette());
const query = computed({ get: () => palette.value.query, set: value => { palette.value = queryFlowPalette(palette.value, value); } });
const folded = ref(readFlowPaletteFold());
const root = useTemplateRef<HTMLElement>("root");
/** @param value - Whether the library shrinks to its expand button. Focus follows to the replacing toggle. */
function fold(value: boolean): void {
  folded.value = value;
  saveFlowPaletteFold(value);
  void nextTick(() => root.value?.querySelector<HTMLElement>("[data-palette-toggle]")?.focus());
}
const groups = computed(() => flowPaletteGroups(locale.value, query.value));
</script>

<template>
  <aside v-if="folded && !compact" ref="root" class="qk-flow-editor__palette qk-flow-editor__palette--folded" :aria-label="t('图形库')">
    <QuireIconButton :label="t('展开图形库')" size="sm" data-palette-toggle @click="fold(false)"><QuireIcon name="panelLeftOpen" /></QuireIconButton>
  </aside>
  <aside v-else ref="root" :class="compact ? 'qk-flow-editor__sheet' : 'qk-flow-editor__palette'" :aria-label="t('图形库')">
    <div class="qk-flow-editor__palette-head">
      <QuireInput v-model="query" :aria-label="t('搜索图形')" :placeholder="t('搜索图形')" width="100%" clearable />
      <QuireIconButton v-if="!compact" inline class="qk-panel-close" :label="t('收起图形库')" data-palette-toggle @click="fold(true)"><QuireIcon name="panelLeftClose" /></QuireIconButton>
    </div>
    <div class="qk-flow-editor__palette-groups">
      <QuireCollapsible v-for="group in groups" :key="group.label" :title="t(group.label)" variant="plain" class="qk-flow-editor__shape-group"
        :open="flowGroupOpen(palette, group.label)" @update:open="palette = toggleFlowGroup(palette, group.label, !!$event)">
        <template #trigger><span class="qk-flow-editor__group-label">{{ t(group.label) }}<span aria-hidden="true">{{ group.shapes.length }}</span></span></template>
        <div class="qk-flow-editor__shapes">
          <QuireTooltipRoot v-for="item in group.shapes" :key="item.shape" placement="right">
            <QuireTooltipTrigger as-child>
              <QuireButton :aria-label="t('插入{label}', { label: t(item.label) })" variant="ghost" size="sm" :disabled="disabled" class="qk-flow-editor__shape" @pointerdown="!compact && emit('drag', item.shape, $event)" @dragstart.prevent @click="emit('insert', item.shape)">
                <svg :viewBox="item.viewBox" aria-hidden="true"><path :d="item.outline" /><path v-if="item.detail" :d="item.detail" class="qk-flow-editor__shape-detail" /></svg>
              </QuireButton>
            </QuireTooltipTrigger>
            <QuireTooltipContent :content="t(item.label)" />
          </QuireTooltipRoot>
        </div>
      </QuireCollapsible>
    </div>
    <p v-if="!groups.length" class="qk-flow-editor__palette-hint" role="status">{{ t('没有匹配的图形') }}</p>
  </aside>
</template>
