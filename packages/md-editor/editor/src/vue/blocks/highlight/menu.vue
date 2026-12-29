<script setup lang="ts">
import { computed } from "vue";
import { QuireIcon, QuireMenuSubmenu } from "@quirekit/ui/vue";
import type { SourceBlockControls } from "@quirekit/msfe-core";
import { mdBlockHighlight } from "../../../workspace/blocks/palette";
import type { MdEditorLocale } from "../../types";
import { blockLabels } from "../labels";
import Palettes from "./palettes.vue";
const props = defineProps<{
  /** Exact captured block; only a highlight container shows color settings. */ controls: SourceBlockControls;
  /** Product language. */ locale: MdEditorLocale;
  /** Render the palettes directly, for the mobile bottom panel. */ inline?: boolean;
}>();
const emit = defineEmits<{ /** Successful color change. */ close: [] }>();
const current = computed(() => mdBlockHighlight(props.controls));
</script>
<template>
  <template v-if="current">
    <Palettes v-if="inline" :controls="controls" :current="current" :locale="locale" @close="emit('close')" />
    <QuireMenuSubmenu v-else width="auto" :content-props="{ 'aria-label': blockLabels(locale).colors }">
      <template #leading><QuireIcon name="fillColor" /></template>
      <template #trigger>{{ blockLabels(locale).colors }}</template>
      <Palettes :controls="controls" :current="current" :locale="locale" @close="emit('close')" />
    </QuireMenuSubmenu>
  </template>
</template>
