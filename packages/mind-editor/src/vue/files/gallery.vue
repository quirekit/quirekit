<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { computed, ref } from "vue";
import { QuirePresetGallery, QuireEmptyState, QuireIcon, QuireInput, QuireSelect } from "@quirekit/ui/vue";
import type { MindMapTemplateId } from "@quirekit/mind-map";
import type { MindEditorGalleryProps } from "./types";
import { mindTemplateGallery } from "../../ui/files/catalog";
import TemplatePreview from "./preview.vue";
const { t } = useMindEditorMessages();
const props = defineProps<MindEditorGalleryProps>();
const emit = defineEmits<{ /** Reviews a template without writing the current document. */ choose: [id: MindMapTemplateId] }>();
const category = ref("all"), query = ref("");
const gallery = computed(() => mindTemplateGallery(props.templates,category.value,query.value,t));

/** @param value - Template key selected in the filtered gallery. */
function choose(value: string): void {
  const template = gallery.value.byId.get(value);
  if (template) emit("choose", template.id);
}
</script>

<template>
  <section class="qk-mind-editor__gallery" :aria-label="t('library')" tabindex="-1">
    <div class="qk-mind-editor__gallery-heading"><h2>{{ t('startTemplate') }}</h2><span>{{ t('templateCount', { count: gallery.presets.length }) }}</span></div>
    <div class="qk-mind-editor__gallery-filters">
      <QuireSelect v-model="category" :label="t('category')" :items="gallery.categories" size="sm" width="140px" />
      <QuireInput v-model="query" :aria-label="t('searchTemplates')" :placeholder="t('searchTemplates')" size="sm" width="100%" clearable><template #leading><QuireIcon name="search" /></template></QuireInput>
    </div>
    <div class="qk-mind-editor__gallery-scroll">
      <QuirePresetGallery :label="t('library')" hide-label :items="gallery.presets" :model-value="selected ?? null"
        min-item-width="165px" max-height="none" reserve-columns :disabled="disabled" @select="choose">
        <template #preview="{ item }">
          <TemplatePreview :document="gallery.byId.get(item.value)!.document" :renderer="renderer" :theme="theme" />
        </template>
        <template #empty><QuireEmptyState size="sm" :title="t('noTemplates')" /></template>
      </QuirePresetGallery>
    </div>
  </section>
</template>
