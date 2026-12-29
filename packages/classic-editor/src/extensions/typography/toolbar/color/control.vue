<script setup lang="ts">
import { EditorUIColorButton } from "@quirekit/editor-ui/vue";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { useClassicColorToolbar } from "./factory";
const props = defineProps<{
  /** Current configured entry and its document-command adapter. */
  scope: QuireKitToolbarRendererScope;
}>();
const { disclosureLabel, pickerProps, actionState, recentColors, editableColor, resetActive, previewColor, commitColor, resetColor, applyCurrentColor } = props.scope.context as ReturnType<typeof useClassicColorToolbar>;
</script>
<template>
 <EditorUIColorButton :scope="scope" :disclosure-label="disclosureLabel" :color="editableColor" :reset-active="resetActive"
  :recent-colors="recentColors" :picker-props="pickerProps" :action-state="actionState"
  @action="applyCurrentColor" @preview="previewColor" @commit="commitColor" @reset="resetColor" />
</template>
