<script setup lang="ts">
import { useFlowMessages } from "./messages";
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from "vue";
import { QuireButton, QuireCollapsible, QuireIcon, QuireIconButton, QuireInput, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import type { FlowchartShape } from "@quirekit/flowchart";
import { flowShapeGroups } from "../ui/shapes";

const { t } = useFlowMessages();
defineProps<{ disabled: boolean; compact?: boolean }>();
const emit = defineEmits<{ insert: [shape: FlowchartShape]; drag: [shape: FlowchartShape, event: PointerEvent] }>();
const query = ref(""), collapsed = reactive<Record<string, boolean>>(Object.fromEntries(flowShapeGroups.filter(group => group.folded).map(group => [group.label, true]))), searchCollapsed = reactive<Record<string, boolean>>({});
watch(query, () => { for (const key of Object.keys(searchCollapsed)) delete searchCollapsed[key]; });
/** Per-viewer preference; unavailable storage only forgets the choice. */
const FOLDED_KEY = "quirekit:flow-editor:palette-folded";
const folded = ref((() => { try { return window.localStorage.getItem(FOLDED_KEY) === "1"; } catch { return false; } })());
const root = useTemplateRef<HTMLElement>("root");
/** @param value - Whether the library shrinks to its expand button. Focus follows to the replacing toggle. */
function fold(value: boolean): void {
  folded.value = value;
  try { window.localStorage.setItem(FOLDED_KEY, value ? "1" : "0"); } catch { /* 存不了只是下次恢复展开 */ }
  void nextTick(() => root.value?.querySelector<HTMLElement>("[data-palette-toggle]")?.focus());
}
const groups = computed(() => {
  const search = query.value.trim().toLocaleLowerCase();
  return flowShapeGroups.map(group => ({ ...group, shapes: group.shapes.filter(item => `${t(item.label)} ${item.label} ${item.shape}`.toLocaleLowerCase().includes(search)) })).filter(group => group.shapes.length);
});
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
        :open="!(query.trim() ? searchCollapsed : collapsed)[group.label]" @update:open="(query.trim() ? searchCollapsed : collapsed)[group.label] = !$event">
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
