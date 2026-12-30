<script setup lang="ts">
import { computed } from "vue";
import { EditorUIHostSlot } from "@quirekit/editor-ui/vue/workspace";
import { resolveEditorEmbedding } from "@quirekit/editor-ui/workspace";
import type { ClassicEditorShellModel } from "../types";
import ClassicEditorDocumentIdentity from "./title-bar/document-identity.vue";
import ClassicEditorProductMenu from "./title-bar/product-menu.vue";

/** Reactive inputs rendered by the document identity row. */
interface ClassicEditorTitleBarProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorTitleBarProps>();
const embedding = computed(() => resolveEditorEmbedding(props.model.options.embedded));
</script>

<template>
  <div class="qk-classic-editor__title-bar" data-qk-shell-row="identity">
    <div class="qk-classic-editor__title-leading">
      <ClassicEditorProductMenu :model="model" />
      <ClassicEditorDocumentIdentity v-if="!embedding.embedded" :model="model" />
      <EditorUIHostSlot v-if="embedding.start" :mount="embedding.start" />
    </div>
  </div>
</template>
