<script setup lang="ts">
import { EditorUIDocumentTitle } from "@quirekit/editor-ui/vue/workspace";
import { computed, toRef } from "vue";
import { useClassicEditorShellContributions } from "../../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../../types";
import ClassicEditorBrandMark from "../classic-editor-brand-mark.vue";

/** Reactive inputs rendered by the product and document identity. */
interface ClassicEditorDocumentIdentityProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorDocumentIdentityProps>();
const { message } = useClassicEditorShellContributions(toRef(props, "model"));
const documentName = computed(() => (
  props.model.context?.instance.documentName ?? message("untitledDocument")
));
const status = computed(() => props.model.context?.instance.documentStatus ?? "");
// The name stays read-only until an instance is mounted; read as a value, not from the context object.
const unmounted = computed(() => props.model.context === undefined);
</script>

<template>
  <div class="qk-classic-editor__document-identity">
    <ClassicEditorBrandMark />
    <span class="qk-classic-editor__product-name">QuireKit</span>
    <span class="qk-classic-editor__identity-separator" aria-hidden="true" />
    <div class="qk-classic-editor__document-title">
      <EditorUIDocumentTitle :filename="documentName" :label="message('documentName')" :placeholder="message('untitledDocument')"
        :read-only="unmounted" @rename="model.context?.instance.setDocumentName($event)" />
      <span v-if="status" class="qk-classic-editor__document-status" role="status" :title="status">{{ status }}</span>
    </div>
  </div>
</template>
