<script setup lang="ts">
import { watch, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import type { EditorBlockMarqueePreview } from "@quirekit/editor-ui";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { bindBlockMarquee } from "../../ui/blocks/marquee";

const props = defineProps<{ editor: Editor; viewport: HTMLElement }>();
const preview = shallowRef<EditorBlockMarqueePreview | null>(null);
watch([() => props.editor, () => props.viewport], ([editor, viewport], _, cleanup) => {
  cleanup(bindBlockMarquee(editor, viewport, value => { preview.value = value; }));
}, { immediate: true });
</script>

<template>
  <EditorUIAnchoredOverlay :show="!!preview" :anchor="preview?.rect ?? null" unconstrained layer="chrome">
    <div v-if="preview" data-block-marquee :data-block-count="preview.count" aria-hidden="true"
      class="qk-block-marquee" :style="{ width: `${preview.rect.width}px`, height: `${preview.rect.height}px` }" />
  </EditorUIAnchoredOverlay>
</template>
