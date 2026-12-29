<script setup lang="ts">
import { editorColorIcon } from "../../formatting/color";
import EditorUIColorSplitButton from "./color-split-button.vue";
import type { EditorUIColorButtonProps } from "./types";

withDefaults(defineProps<EditorUIColorButtonProps>(), { empty: undefined });
const emit = defineEmits<{ action: []; preview: [color: string]; commit: [color: string]; reset: [] }>();
</script>

<template>
  <EditorUIColorSplitButton :label="label ?? scope.item.label" :action-label="actionLabel ?? label ?? scope.item.label"
    :disclosure-label="disclosureLabel" :picker-label="pickerLabel ?? disclosureLabel" :action-state="actionState"
    :disabled="scope.disabled" :open="scope.expanded" :trigger-attributes="scope.item.attributes"
    :color="color" :icon="icon ?? scope.item.icon" v-bind="editorColorIcon(scope.item, color, empty, accentColor)" :reset-active="resetActive" :recent-colors="recentColors"
    :picker-props="{ contentAttributes: scope.item.overlayProps?.contentAttributes ?? {}, ...pickerProps,
      ...(scope.item.overlayProps?.portalTarget ? { portalTarget: scope.item.overlayProps.portalTarget } : {}) }"
    @action="emit('action')" @update:open="scope.setExpanded" @preview="emit('preview', $event)"
    @commit="emit('commit', $event)" @reset="emit('reset')" />
</template>
