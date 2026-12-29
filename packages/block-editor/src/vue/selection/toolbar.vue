<script setup lang="ts">
import { computed, markRaw } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay, EditorUIObjectToolbar } from "@quirekit/editor-ui/vue";
import { useBlockLocale } from "../localization/use-locale";
import { blockSelectionItems } from "../../ui/selection/actions";
import { useSelectionContext } from "./context";
import RuleColor from "../rule/color.vue";

const { t, locale } = useBlockLocale();
const props = defineProps<{ /** Document owner. */ editor: Editor; /** Narrow workspace. */ compact: boolean }>();
const { target, anchor, measure, execute, opened } = useSelectionContext(props.editor);
const rule = computed(() => target.value?.node.type.name === "horizontalRule");
const items = computed(() => target.value ? blockSelectionItems(target.value, locale.value) : []);
const renderers = { color: markRaw(RuleColor) };
</script>
<template>
  <EditorUIAnchoredOverlay :show="!!target" :anchor="anchor" :resolve-anchor="measure" :placement="rule ? 'top-start' : 'top'" layer="chrome">
    <EditorUIObjectToolbar v-if="target" :key="target.pos" :label="t(rule ? '分隔线快捷工具' : '脚注快捷工具')" :items="items"
      overflow="scroll" :mode="compact ? 'mobile' : 'desktop'" :popup-presentation="compact ? 'bottom' : 'anchored'"
      :renderers="renderers" :context="{ editor, target }" @execute="execute($event.value)" @open-change="$event.expanded && opened()" />
  </EditorUIAnchoredOverlay>
</template>
