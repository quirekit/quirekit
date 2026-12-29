<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { ref, watch } from "vue";
import type { MindPreviewSource } from "../../ui/files/types";
import { bindMindPreview } from "../../ui/files/thumbnail";
const { t, failure } = useMindEditorMessages();
const props = defineProps<MindPreviewSource>();
const target = ref<HTMLElement>(), source = ref(""), error = ref("");
watch([target, () => props.document, () => props.theme, () => props.renderer, () => props.priority], ([element],_,cleanup) => {
  if (element) cleanup(bindMindPreview(element,props,(image,reason) => {
    source.value = image;
    error.value = reason === undefined ? "" : failure(reason);
  }));
}, { flush: "post" });
</script>

<template>
  <span ref="target" class="qk-mind-editor__template-preview" :aria-busy="!source && !error">
    <img v-if="source" :src="source" :alt="t('fullPreview', { title: document.root.text })" draggable="false" />
    <span v-else class="qk-mind-editor__preview-placeholder" :title="error">{{ error ? t('previewUnavailable') : t('previewLoading') }}</span>
  </span>
</template>
