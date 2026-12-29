<script setup lang="ts">
import { ClassicEditorAnchoredOverlay, type ClassicEditorAnchoredOverlayAnchor } from "@classic/ui/anchored-overlay";
import type { ClassicEditorSelectionPopupProps } from "./types";
import { useClassicEditorSelectionPopup } from "./use-selection-popup";
import { classicSelectionAnchor, resolveClassicEditorSelectionPopupTrigger } from "./geometry";
import SelectionToolbar from "./toolbar/toolbar.vue";

const props = defineProps<ClassicEditorSelectionPopupProps>();
const { executeSelection, items, trigger, selectionKey, show, updateVisibility } = useClassicEditorSelectionPopup(props);
/** @returns The complete current selection geometry, before any boundary adjustment. */
function resolveAnchor(): ClassicEditorAnchoredOverlayAnchor | null {
  const current = resolveClassicEditorSelectionPopupTrigger(props.model.context);
  if (!current || !trigger.value || current.from !== trigger.value.from || current.to !== trigger.value.to) return null;
  return classicSelectionAnchor(current, !!props.model.compact);
}
</script>

<template>
  <ClassicEditorAnchoredOverlay v-if="root !== undefined" :show="show" :anchor="resolveAnchor()"
    :resolve-anchor="resolveAnchor" :editor-root="root" placement="top" overlay-family="selection-popup"
    @update:show="updateVisibility">
    <template #default="{ ownerAttributes, style, portalTarget }">
      <SelectionToolbar v-if="trigger" :key="selectionKey!" v-bind="ownerAttributes"
        :style="style" :model="model" :items="items" :trigger="trigger"
        :parent-id="ownerAttributes['data-qk-classic-overlay']" :portal-target="portalTarget"
        @action="executeSelection" />
    </template>
  </ClassicEditorAnchoredOverlay>
</template>
