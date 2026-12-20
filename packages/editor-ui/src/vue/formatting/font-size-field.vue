<script setup lang="ts">
import { computed } from "vue";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { projectFontSizeField } from "../../formatting/font-size-field";
import { resolveEditorFontSizeSelection } from "../../formatting/font-size";
import EditorUIFontField from "./font-field.vue";

const props = defineProps<{
  /** Toolbar interaction and command owner. */
  scope: QuireKitToolbarRendererScope;
  /** Product language for named sizes. */
  locale: "zh-CN" | "en";
  /** Current point size, or null when mixed or unset. */
  points: number | null;
  /** Accessible field label. */
  label: string;
  /** Copy for a mixed or unset selection. */
  placeholder: string;
  /** Host presentation for mixed or inherited sizes. */
  formatState?: string;
  /** Product input ownership and language markers. */
  contentProps?: Record<string, unknown>;
  /** Product control selector. */
  controlClass?: string;
}>();
const emit = defineEmits<{ select: [points: number] }>();
const field = computed(() => projectFontSizeField(props.locale, props.points));

/** @param value - Named, numeric or manually entered point size. */
function choose(value: string | number | null | undefined): void {
  const points = resolveEditorFontSizeSelection(value ?? null);
  if (points !== null) emit("select", points);
}
</script>

<template>
  <EditorUIFontField :scope="scope" kind="size" :label="label" :value="field.value" :options="field.options"
    :placeholder="placeholder" :format-state="formatState" :control-class="controlClass" :content-props="contentProps"
    allow-custom-value @select="choose" />
</template>
