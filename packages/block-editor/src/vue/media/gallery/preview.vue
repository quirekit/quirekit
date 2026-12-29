<script setup lang="ts">
import { useBlockLocale } from "../../localization/use-locale";
import { ref } from "vue";
import type { Editor } from "@quirekit/core";
import { QuireImagePreview, QuireIconButton, QuireIcon } from "@quirekit/ui/vue";
import { blockMediaPreview } from "../../../ui/media/gallery/items";
import type { BlockMediaGallery } from "../../../ui/media/gallery/types";

const { t, localize } = useBlockLocale();

const props = defineProps<{
  /** Source owner, used only for the fallback focus target. */ editor: Editor;
  /** Ordered resources and the opening object. */ gallery: BlockMediaGallery;
}>();
const emit = defineEmits<{ close: [] }>();
const index = ref(props.gallery.index);
const {toolbar, portalTarget, finalFocus, download} = blockMediaPreview(props.editor,props.gallery);
</script>
<template>
  <QuireImagePreview open v-model:index="index" :items="localize(gallery.items)" :toolbar="toolbar"
    :portal-target="portalTarget" :final-focus-el="finalFocus" @update:open="!$event && emit('close')">
    <template #actions>
      <QuireIconButton :label="t('下载图片')" variant="text" size="md" @click="download(index,t('图片'))"><QuireIcon name="download" :size="20" /></QuireIconButton>
    </template>
  </QuireImagePreview>
</template>
