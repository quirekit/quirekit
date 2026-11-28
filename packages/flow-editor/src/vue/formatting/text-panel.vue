<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { computed, ref, watch } from "vue";
import { QuireButton, QuireField, QuireInputNumber, QuireIcon, QuireToolbar, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import type { FlowchartNodeStyle } from "@quirekit/flowchart";
import type { FlowFormattingContext, FlowTextIntent } from "./types";

const { t } = useFlowMessages();
const props = defineProps<{
  /** Public Toolbar-managed popup and guarded execution context. */
  scope: QuireKitToolbarRendererScope;
}>();
const context = computed(() => props.scope.context as FlowFormattingContext);
const owner = { editor: context.value.editor, selection: JSON.stringify(context.value.state.selectedIds) };
const initial = context.value.state.selectedStyle;
const fontSize = ref(initial.fontSize === null ? "" : String(initial.fontSize));
const padding = ref(initial.padding === null ? "" : String(initial.padding));
const horizontal = ref(initial.textAlign), vertical = ref(initial.verticalAlign), bold = ref(initial.bold);
/** @param entries - Aligned label choices. @param active - Current common value. @returns Public toggle entries with truthful mixed state. */
function choices(entries: readonly (readonly [string, string])[], active: string | null): readonly QuireKitToolbarEntry[] {
  return entries.map(([value, label]) => ({ value, label: t(label), text: t(label), kind: "toggle", pressed: value === active }));
}
const horizontalItems = computed(() => choices([["left", "左对齐"], ["center", "居中"], ["right", "右对齐"]], horizontal.value));
const verticalItems = computed(() => choices([["top", "顶端"], ["middle", "中部"], ["bottom", "底端"]], vertical.value));
const weightItems = computed(() => choices([["normal", "常规"], ["bold", "加粗"]], bold.value === null ? null : bold.value ? "bold" : "normal"));
/** @param style - One edited field, applied at once to the selection that opened the panel. */
function apply(style: FlowchartNodeStyle): void {
  if (props.scope.disabled || !owner.editor || owner.editor !== context.value.editor || owner.selection !== JSON.stringify(context.value.state.selectedIds)) return;
  props.scope.execute({ kind: "typography", style, editor: owner.editor, selection: owner.selection } satisfies FlowTextIntent);
}
/** @param key - Alignment axis or weight. @param event - Chosen value. */
function choose(key: "textAlign" | "verticalAlign" | "bold", event: QuireKitToolbarExecuteEvent): void {
  if (key === "textAlign") { horizontal.value = event.value as NonNullable<FlowchartNodeStyle["textAlign"]>; apply({ textAlign: horizontal.value }); }
  else if (key === "verticalAlign") { vertical.value = event.value as NonNullable<FlowchartNodeStyle["verticalAlign"]>; apply({ verticalAlign: vertical.value }); }
  else { bold.value = event.value === "bold"; apply({ bold: bold.value }); }
}
/** @param key - Numeric field. @param value - Typed value; out-of-range drafts wait for a valid number. */
function number(key: "fontSize" | "padding", value: string): void {
  const parsed = Number(value), [min, max] = key === "fontSize" ? [10, 72] : [0, 80];
  if (value.trim() !== "" && Number.isFinite(parsed) && parsed >= min && parsed <= max) apply({ [key]: parsed });
}
watch([() => context.value.editor, () => JSON.stringify(context.value.state.selectedIds), () => props.scope.disabled], () => props.scope.setExpanded(false), { flush: "sync" });
</script>

<template>
  <div class="qk-flow-text-panel" role="group" :aria-label="t('图形文字属性')">
    <div class="qk-flow-text-panel__numbers">
      <QuireField width="100%" :label="t('字号（px）')" v-slot="{ controlProps }">
        <QuireInputNumber width="100%" v-bind="controlProps" v-model="fontSize" :label="t('字号（px）')" :placeholder="t('混合')" :min="10" :max="72" :step="1" :small-step="0.5" :disabled="scope.disabled" @update:model-value="number('fontSize', String($event ?? ''))" />
      </QuireField>
      <QuireField width="100%" :label="t('内边距（px）')" v-slot="{ controlProps }">
        <QuireInputNumber width="100%" v-bind="controlProps" v-model="padding" :label="t('内边距（px）')" :placeholder="t('混合')" :min="0" :max="80" :disabled="scope.disabled" @update:model-value="number('padding', String($event ?? ''))" />
      </QuireField>
    </div>
    <QuireToolbar :label="t('字重')" :items="weightItems" align="start" @execute="choose('bold', $event)" />
    <QuireToolbar :label="t('水平对齐')" :items="horizontalItems" align="start" @execute="choose('textAlign', $event)" />
    <QuireToolbar :label="t('垂直对齐')" :items="verticalItems" align="start" @execute="choose('verticalAlign', $event)" />
    <QuireButton v-if="context.state.selectedIds.length === 1 && !context.state.selectedShapes.some(shape => ['image', 'group', 'er-entity', 'uml-class'].includes(shape))" variant="outline" :disabled="scope.disabled" @click="scope.execute('rich-text'); scope.setExpanded(false)"><QuireIcon name="textCursorInput" />{{ t('局部文字格式…') }}</QuireButton>
  </div>
</template>

<style scoped>
.qk-flow-text-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--qk-space-group); min-width: 0; width: 300px; max-width: 100%; }
.qk-flow-text-panel__numbers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--qk-space-inline); }
</style>
