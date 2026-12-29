<script setup lang="ts">
import type { MdDocumentPreview } from "../../commands/types";
import { mdEditorMessages } from "../messages";
import MdProse from "../prose.vue";
import type { MdEditorLocale } from "../types";
import "./preview.css";

defineProps<{
  /** Host's read-only projection. */ preview:MdDocumentPreview;
  /** Link identity and destination. */ url:string;
  /** Control language. */ locale:MdEditorLocale;
}>();
const emit = defineEmits<{ /** Navigating dismisses the modeless card. */ close:[] }>();
</script>
<template>
  <div class="md-document-preview" data-md-document-preview>
    <div class="md-document-preview__body">
      <MdProse :content="preview.markdown" :identity="url" :locale="locale" />
    </div>
    <footer class="md-document-preview__footer">
      <span class="md-document-preview__description qk-layout-truncate">{{ preview.description }}</span>
      <a class="md-document-preview__open" :href="url" @click="emit('close')">{{ mdEditorMessages[locale].openDocument }}</a>
    </footer>
  </div>
</template>
