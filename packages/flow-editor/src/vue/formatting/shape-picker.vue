<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { computed, ref, watch } from "vue";
import { QuirePresetGallery, QuireEmptyState, QuireInput, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { canReplaceFlowchartShape, type FlowchartShape } from "@quirekit/flowchart";
import { flowShapeGroups } from "../../ui/shapes";
import type { FlowFormattingContext, FlowShapeIntent } from "./types";
import "./styles.css";

const { t } = useFlowMessages();
const props = defineProps<{ /** Public toolbar popup and neutral controller. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as FlowFormattingContext), query = ref("");
const owner = context.value.editor!, expected = owner.getGeometry();
const selected = new Set(context.value.state.selectedShapes);
const groups = computed(() => flowShapeGroups.map(group => ({ ...group, shapes: group.shapes.filter(item => canReplaceFlowchartShape(item.shape)
  && `${t(item.label)} ${item.label} ${item.shape}`.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())) })).filter(group => group.shapes.length));
const presets = computed(() => groups.value.map(group => ({
  label: t(group.label),
  items: group.shapes.map(item => ({ value: item.shape, label: t(item.label) })),
  current: selected.size === 1 ? group.shapes.find(item => selected.has(item.shape))?.shape ?? null : null
})));
const byShape = new Map(flowShapeGroups.flatMap(group => group.shapes.map(item => [String(item.shape), item] as const)));
/** @param shape - Chosen ordinary silhouette. */
function apply(shape: FlowchartShape): void {
  if (props.scope.disabled || owner !== context.value.editor) return;
  props.scope.execute({ kind: "shape", editor: owner, expected, shape } satisfies FlowShapeIntent);
  props.scope.setExpanded(false);
}
watch([() => context.value.editor, () => JSON.stringify(context.value.state.selectedIds), () => props.scope.disabled, () => context.value.contentVersion], () => props.scope.setExpanded(false), { flush: "sync" });
</script>
<template>
  <section class="qk-flow-replace qk-layout-field" :aria-label="t('更换图形')">
    <QuireInput v-model="query" :aria-label="t('查找替换图形')" :placeholder="t('查找图形')" width="100%" clearable />
    <p>{{ t('保留文字、样式、尺寸和连线') }}</p>
    <div class="qk-flow-replace__groups">
      <QuirePresetGallery v-for="group in presets" :key="group.label" :label="group.label"
        :items="group.items" :model-value="group.current" :disabled="scope.disabled"
        min-item-width="62px" max-height="none" reserve-columns @select="apply(byShape.get($event)!.shape)">
        <template #preview="{ item }">
          <svg :viewBox="byShape.get(item.value)!.viewBox" aria-hidden="true">
            <path :d="byShape.get(item.value)!.outline" /><path v-if="byShape.get(item.value)!.detail" :d="byShape.get(item.value)!.detail" />
          </svg>
        </template>
      </QuirePresetGallery>
      <QuireEmptyState v-if="!groups.length" size="sm" role="status" :title="t('没有匹配的图形')" />
    </div>
  </section>
</template>
