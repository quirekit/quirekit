<script setup lang="ts">
import { computed } from "vue";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { EditorHorizontalRuleGallery } from "@quirekit/editor-ui/vue/formatting";
import type { ClassicEditorToolbarContributionState } from "@classic/types";
import { classicRuleGallery, insertClassicRule } from "./controls";
const props = defineProps<{ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => (props.scope.context as ClassicEditorToolbarContributionState).context);
const gallery = computed(() => classicRuleGallery(context.value.locale));

/** @param key - A preset chosen in this instance. */
function insertPresetByKey(key: string): void {
  if (!insertClassicRule(context.value.editor, key)) return;
  context.value.instance.refreshProductUi();
  props.scope.setExpanded(false);
}
</script>
<template>
  <EditorHorizontalRuleGallery class="qk-classic-editor__horizontal-rule-gallery" v-bind="gallery" :disabled="!context.editor.isEditable" @select="insertPresetByKey" />
</template>
