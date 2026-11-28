<script setup lang="ts">
import { computed, toRef } from "vue";
import { QuireMenu, QuireMenuItems } from "@quirekit/ui/vue";
import { useClassicEditorProductPopmenu } from "../popmenu/use-product-popmenu";
import type { ClassicEditorShellModel } from "../types";

/** Reactive inputs required by the product popmenu adapter. */
interface ClassicEditorProductPopmenuProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
  /** Product root that receives bubbling semantic events. */
  readonly root: HTMLElement | undefined;
}

const props = defineProps<ClassicEditorProductPopmenuProps>();
const { active, close, execute, options } = useClassicEditorProductPopmenu(
  toRef(props, "model"),
  toRef(props, "root")
);
// Read as values, so a replaced context alone does not rerender the closed menu.
const locale = computed(() => props.model.context?.locale);
const anchorPoint = computed(() => ({ x: active.value?.x ?? 0, y: active.value?.y ?? 0 }));
</script>

<template>
  <QuireMenu :open="active !== null && options.length > 0" :anchor-point="anchorPoint" :lang="locale"
    :portal-target="root?.ownerDocument.body ?? 'body'" @update:open="!$event && close()">
    <QuireMenuItems :items="options" @select="execute" />
  </QuireMenu>
</template>
