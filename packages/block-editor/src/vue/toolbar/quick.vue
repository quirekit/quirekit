<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { EditorUIAnchoredOverlay, type EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/vue";
import { bindBlockSelectionToolbar } from "../../ui/toolbar/quick";
import { useBlockFontScope } from "./fonts/state";
import type { BlockToolbarProps } from "../types";
import BlockToolbar from "./toolbar.vue";
import { useBlockLinkScope } from "../links/state";
const props = defineProps<BlockToolbarProps & { viewport: HTMLElement; compact: boolean }>();
const emit = defineEmits<{ feedback: [message: string] }>();
const open = ref(false), anchor = shallowRef<EditorUIAnchoredOverlayAnchor | null>(null);
const { dialog } = useBlockFontScope(props.editor);
const { target: linkTarget } = useBlockLinkScope(props.editor);
let toolbar: ReturnType<typeof bindBlockSelectionToolbar> | undefined;
watch(dialog, value => { if (value) toolbar?.close(); });
watch(linkTarget, value => { if (value) toolbar?.close(); });
onMounted(() => {
  toolbar = bindBlockSelectionToolbar(props.editor, props.viewport, rect => {
    if (rect) anchor.value = { x: rect.x, y: rect.y, rects: [rect] };
    open.value = !!rect;
  }, () => !!dialog.value || !!linkTarget.value);
});
onBeforeUnmount(() => toolbar?.destroy());
</script>
<template>
  <EditorUIAnchoredOverlay :show="open" :anchor="anchor" placement="top-start" layer="chrome" :resolve-anchor="() => { toolbar?.measure(); return anchor; }">
    <div data-block-selection-toolbar :data-compact="compact || undefined" @pointerdown.stop>
      <BlockToolbar :editor="editor" :format="format" :editable="editable" :undo="undo" :redo="redo" selection :compact="compact" @feedback="emit('feedback', $event)" />
    </div>
  </EditorUIAnchoredOverlay>
</template>
