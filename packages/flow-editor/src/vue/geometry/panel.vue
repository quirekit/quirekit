<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { computed, reactive, shallowRef, watch } from "vue";
import { QuireField, QuireInputNumber, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { FlowchartGeometryField, FlowchartGeometryPatch } from "@quirekit/flowchart";
import type { FlowFormattingContext, FlowGeometryIntent } from "../formatting/types";

const { t } = useFlowMessages();
const props = defineProps<{
  /** Shared Toolbar popup, identity and public command context. */ scope: QuireKitToolbarRendererScope;
}>();
const context = computed(() => props.scope.context as FlowFormattingContext);
const owner = context.value.editor!, snapshot = shallowRef(owner.getGeometry());
const fields: readonly { key: FlowchartGeometryField; label: string; min: number; max: number }[] = [
  { key: "width", label: "宽度", min: 20, max: 10000 }, { key: "height", label: "高度", min: 20, max: 10000 },
  { key: "x", label: "X 坐标", min: -1e6, max: 1e6 }, { key: "y", label: "Y 坐标", min: -1e6, max: 1e6 },
  { key: "rotation", label: "旋转角度", min: 0, max: 359.999999 },
];
/** @returns Field drafts read from the current geometry; mixed values stay empty. */
const read = () => Object.fromEntries(fields.map(f => [f.key, snapshot.value.values[f.key] === null ? "" : String(snapshot.value.values[f.key])])) as Record<FlowchartGeometryField, string>;
const values = reactive(read());
/** @param field - Numeric contract. @returns Whether the draft differs from the geometry and is a finite value in range. */
function invalid(field: typeof fields[number]): boolean {
  const value = values[field.key], number = Number(value);
  return value !== read()[field.key] && (!value.trim() || !Number.isFinite(number) || number < field.min || number > field.max);
}
// Changes this panel applied itself refresh its values instead of closing it.
let applying = false;
/** @param field - Committed property; applies only a valid value that differs from the current geometry. */
function commit(field: typeof fields[number]): void {
  const value = values[field.key];
  if (invalid(field) || value === read()[field.key] || props.scope.disabled || owner !== context.value.editor) return;
  applying = true;
  props.scope.execute({ kind: "geometry", editor: owner, expected: snapshot.value, patch: { [field.key]: Number(value) } as FlowchartGeometryPatch } satisfies FlowGeometryIntent);
}
watch(() => context.value.contentVersion, () => {
  if (!applying) return;
  applying = false;
  snapshot.value = owner.getGeometry();
  Object.assign(values, read());
}, { flush: "sync" });
watch([() => context.value.editor, () => JSON.stringify(context.value.state.selectedIds), () => props.scope.disabled, () => context.value.contentVersion], () => { if (!applying) props.scope.setExpanded(false); });
</script>

<template>
  <div class="qk-flow-geometry" role="group" :aria-label="t('位置与尺寸')">
    <div class="qk-flow-geometry__fields">
      <QuireField v-for="field in fields" :key="field.key" :label="t(field.label)" width="100%" :disabled="scope.disabled || !snapshot.editable[field.key]" :mixed="snapshot.values[field.key] === null && !values[field.key]" :mixed-text="t('多个值')" :invalid="invalid(field)" :error-text="t('请输入有效范围内的数值')">
        <template #meta>{{ field.key === "rotation" ? "°" : "px" }}</template>
        <template #default="{ controlProps }">
        <QuireInputNumber v-bind="controlProps" v-model="values[field.key]" :label="t(field.label)" width="100%" :placeholder="t('混合')" :min="field.min" :max="field.max" :step="1" :small-step="0.1" :large-step="10" :clamp-value-on-blur="false"
          @focus-change="!$event.focused && commit(field)" @keydown.enter.prevent="commit(field)" />
        </template>
      </QuireField>
    </div>
  </div>
</template>
<style scoped>
.qk-flow-geometry { display: grid; gap: var(--qk-space-group); width: 292px; max-width: 100%; min-width: 0; }
.qk-flow-geometry__fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--qk-space-inline); }
</style>
