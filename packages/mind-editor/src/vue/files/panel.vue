<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { QuirePresetGallery, QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import type { MindMapTemplateId } from "@quirekit/mind-map";
import { createMindFileSession, initialMindFileState, mindFileLocked } from "../../ui/files/session";
import { createMindTemplateCatalog, localizeMindTemplates, mindEditorSheetItems } from "../../ui/files/catalog";
import type { MindEditorImportReport } from "../../ui/files/types";
import type { MindEditorFilesProps } from "./types";
import TemplatePreview from "./preview.vue";
import TemplateGallery from "./gallery.vue";
import FeedbackDialog from "../feedback/dialog.vue";
import { createMindEditorPreviewRenderer } from "../../ui/files/preview";
import "./styles.css";
const { t, locale } = useMindEditorMessages();
const props = defineProps<MindEditorFilesProps>();
const emit = defineEmits<{
  /** Closes this optional consumer. */ close: [];
  /** Reports a completed import without retaining its source documents. */ imported: [report: MindEditorImportReport];
}>();
const panel = ref<HTMLElement>(), detail = ref<HTMLElement>(), canvases = ref<HTMLElement>(), renderer = createMindEditorPreviewRenderer();
const file = shallowRef(initialMindFileState());
const session = createMindFileSession({
  get editor() { return props.editor; },
  get locale() { return locale.value; },
  close(report) {
    emit("close");
    if (report) emit("imported",report);
  }
},next => { file.value = next; });
const importing = computed(() => !!props.importFile);
const pendingFile = computed(() => file.value.pending);
const sheetOptions = computed(() => mindEditorSheetItems(pendingFile.value,t));
const templateId = ref<MindMapTemplateId | null>(null);
const disabled = computed(() => mindFileLocked(props.state) || file.value.applying || file.value.reading);
const sources = props.importFile ? [] : createMindTemplateCatalog();
const templates = computed(() => localizeMindTemplates(sources,locale.value));
const template = computed(() => templates.value.find(value => value.id === templateId.value));
onMounted(() => {
  panel.value?.focus({preventScroll:true});
  if (props.importFile) void session.open(props.importFile);
});
watch(pendingFile, () => canvases.value?.focus({preventScroll:true}),{flush:"post"});
onBeforeUnmount(() => { session.dispose(); renderer.dispose(); });
/** Returns to the filtered gallery with the current draft unchanged. */
function clearPreview(): void {
  templateId.value = null;
  void nextTick(() => panel.value?.querySelector<HTMLElement>(".qk-mind-editor__gallery")?.focus({preventScroll:true}));
}
/** @param id - Review the selected template without writing to the current map. */
function choose(id: MindMapTemplateId): void {
  if (disabled.value) return;
  templateId.value = id;
  void nextTick(() => detail.value?.focus({preventScroll:true}));
}
/** @returns The file entry after an import or template application fails. */
function feedbackFocus(): HTMLElement | null {
  return panel.value?.querySelector<HTMLElement>("button:not(:disabled)") ?? null;
}
</script>

<template>
  <aside ref="panel" class="qk-mind-editor__files" :class="{ 'qk-mind-editor__files--preview': !!template }" :aria-label="t('files')" tabindex="-1" @keydown="session.keydown">
    <header class="qk-mind-editor__files-header">
      <strong>{{ importing ? t('importTitle') : t('files') }}</strong>
      <span v-if="file.reading || file.applying" class="qk-mind-editor__outline-note">{{ file.reading ? t('readingFile') : t('loading') }}</span>
      <QuireIconButton inline class="qk-panel-close" :label="t('closeFiles')" :disabled="file.applying" @click="session.close"><QuireIcon name="close" /></QuireIconButton>
    </header>
    <FeedbackDialog :message="file.message" :title="t('importFailed')" :final-focus-el="feedbackFocus" @close="session.dismissError" />
    <div class="qk-mind-editor__files-body">
      <section v-if="pendingFile" ref="canvases" class="qk-mind-editor__gallery qk-mind-editor__file-sheets" :aria-label="t('chooseCanvas')" tabindex="-1">
        <div class="qk-mind-editor__file-detail-heading"><strong class="qk-mind-editor__file-name">{{ pendingFile.name }}</strong>
          <QuireButton size="sm" variant="ghost" :disabled="file.applying" @click="session.close">{{ t('cancelImport') }}</QuireButton></div>
        <p class="qk-mind-editor__outline-note">{{ t('sheetCount', { count: pendingFile.sheets.length }) }}</p>
        <div class="qk-mind-editor__gallery-scroll">
          <QuirePresetGallery :label="t('chooseCanvas')" hide-label :items="sheetOptions"
            :disabled="disabled" min-item-width="165px" max-height="none" reserve-columns
            @select="session.chooseSheet(Number($event))">
            <template #preview="{ item }">
              <TemplatePreview :document="pendingFile.sheets[Number(item.value)]!.document" :renderer="renderer" :theme="theme" />
            </template>
          </QuirePresetGallery>
        </div>
      </section>
      <TemplateGallery v-else-if="!importing" :templates="templates" :renderer="renderer" :theme="theme" :selected="templateId" :disabled="disabled" @choose="choose" />
      <section v-if="!importing" ref="detail" class="qk-mind-editor__file-detail" :aria-label="t('selectedPreview')" tabindex="-1">
        <template v-if="template">
          <div class="qk-mind-editor__file-detail-heading"><strong class="qk-mind-editor__file-name">{{ template.title }}</strong>
            <QuireButton size="xs" variant="ghost" :disabled="file.applying" @click="clearPreview">{{ t('backTemplates') }}</QuireButton></div>
          <p class="qk-mind-editor__outline-note">{{ template.description }}</p>
          <TemplatePreview :document="template.document" :renderer="renderer" :theme="theme" priority="selection" />
          <p class="qk-mind-editor__outline-note">{{ t('centralTopic', { title: template.document.root.text }) }}</p>
          <div class="qk-mind-editor__file-apply"><p class="qk-mind-editor__outline-note">{{ t('replaceWarning') }}</p>
            <QuireButton :disabled="disabled" size="sm" color="primary" variant="solid" @click="session.apply(template.document)">{{ file.applying ? t('applying') : t('useCanvas') }}</QuireButton></div>
        </template>
      </section>
    </div>
  </aside>
</template>
