<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { restoreMdInput } from "../../workspace/view";
import { createMdFileReview, mdFileClasses as classes, mdFilePresentation, downloadMdArtifact } from '../../workspace/files';
import { QuireButton, QuireCollapsible } from "@quirekit/ui/vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { EditorState } from "@quirekit/cm-state";
import type { MdDocxConverter, MdDocxPolicy } from '../../docx/types';
import type { MdEditorExtensionOptions } from '../../types';
import type { MdEditorLocale } from "../types";
import type { MdFileIntent, MdImportAction } from "./types";
import { mdEditorMessages } from "../messages";
import { getMdCommentsBridge } from "../comments/bridge";
import ImportSource from "./source.vue";
import TaskSurface from "../dialogs/surface.vue";

const props = defineProps<{
  /** Canonical source owner. */ editor: MsfeEditor;
  /** Permission and source feedback while the dialog is mounted. */ state: EditorState;
  /** Explicit user action and source ownership. */ intent: MdFileIntent;
  /** Host image, template and loss policy. */ options: MdDocxPolicy;
  /** Host-installed Word converter; absent when only format exporters are installed. */ converter?: MdDocxConverter | undefined;
  /** Installed product syntax used to select default codecs. */ features: MdEditorExtensionOptions;
  /** Product control language. */ locale: MdEditorLocale;
  /** Whether a host-installed picker can change the snapshot's appearance. */ templatePicker?: boolean;
}>();
const emit = defineEmits<{ /** Discard temporary resources and drafts. */ close: []; /** Open the host template picker. */ template: [] }>();
const text = computed(() => mdEditorMessages[props.locale]);
const review = createMdFileReview(props.intent.mode);
const { importing, word } = review;
const draft = shallowRef(review.read()), notice = ref("");
const stop = review.subscribe(() => { draft.value = review.read(); });
const presentation = computed(() => mdFilePresentation(props.intent, props.locale, draft.value));
const body = computed({ get: () => draft.value.body, set: review.edit });
const initial = { policy: { ...props.options }, features: { ...props.features }, converter: props.converter,
  ownerDocument: props.editor.element.ownerDocument };
const invalid = computed(() => {
  void props.state;
  return importing && (props.editor.state.readOnly || !props.intent.anchor?.target());
});
/** Comment marks in a Markdown draft become stand-off comments when the host enabled CriticMarkup import. */
const reviewMarks = computed(() => importing && !word && body.value.includes("{>>") && !!getMdCommentsBridge(props.editor)?.importsReview());
const blocked = computed(() => invalid.value || presentation.value.blocked);
onBeforeUnmount(() => { stop(); review.cancel(); props.intent.anchor?.release(); });
onMounted(() => {
  if (!importing) choose();
  const provider = props.intent.exporter ?? (word ? initial.converter : undefined);
  void provider?.notice?.(props.locale).then(value => { notice.value = value ?? ""; }, () => {});
});
watch(() => props.intent.templateReference, () => { if (!importing) choose(); });

/** End the file draft and restore the canonical editor's focus. */
function close(): void { review.cancel(); emit("close"); restoreMdInput(props.editor); }
/** @param file - Selected local file, omitted to reset the import or reconvert the export. */
function choose(file?: File): void { void review.load({ ...initial, intent: props.intent }, file); }
/** @param action - Explicit whole-source replacement or append. @returns Completion after commit. */
async function apply(action: MdImportAction): Promise<void> {
  if (!blocked.value && await review.apply(props.editor, props.intent, action)) close();
}
/** Download the already reviewed snapshot without mutating the editor. */
function download(): void {
  if (downloadMdArtifact(props.editor, draft.value, presentation.value)) close();
}
</script>
<template>
  <TaskSurface :owner="editor.element" :title="presentation.title" size="large"
    :error="invalid ? text.importConflict : presentation.error" @close="close">
    <div :class="classes.body" :aria-busy="draft.busy">
      <p :class="classes.hint">{{ presentation.hint }}</p>
      <p v-if="notice" :class="classes.notice" data-md-file-notice>{{ notice }}</p>
      <div v-if="!importing" :class="classes.template">
        <p>{{ text.exportStyle }}：{{ presentation.template }}</p>
        <QuireButton v-if="templatePicker" size="xs" variant="text" @click="emit('template')">{{ text.changeExportStyle }}</QuireButton>
      </div>
      <ImportSource v-if="importing" v-model="body" :word="word" :locale="locale" :disabled="draft.busy || !draft.ready" @choose="choose" />
      <p v-if="reviewMarks" role="status">{{ text.criticMarkupFound }}</p>
      <p v-if="draft.busy" role="status" :class="classes.hint">{{ presentation.converting }}</p>
      <div v-else-if="word && (draft.ready || draft.diagnostics.length)" role="status" :class="classes.summary">
        <p>{{ presentation.summary }}<template v-if="presentation.pages">
          <span :class="classes.divider"> · </span>{{ presentation.pages }}</template>
        </p>
        <QuireCollapsible v-if="draft.diagnostics.length" :title="text.wordReportDetails" size="sm" variant="outline">
          <ul :class="classes.diagnostics">
            <li v-for="(item, index) in presentation.report" :key="index">{{ item }}</li>
          </ul>
        </QuireCollapsible>
      </div>
    </div>
    <template #footer>
      <QuireButton variant="text" @click="close">{{ text.cancel }}</QuireButton>
      <template v-if="importing">
        <QuireButton :disabled="blocked" @click="apply('replace')">{{ text.replaceDocument }}</QuireButton>
        <QuireButton color="primary" :disabled="blocked" @click="apply('append')">{{ text.appendDocument }}</QuireButton>
      </template>
      <template v-else>
        <QuireButton v-if="presentation.error" variant="text" @click="choose()">{{ text.wordRetry }}</QuireButton>
        <QuireButton color="primary" :disabled="draft.busy || !draft.ready" @click="download">{{ presentation.download }}</QuireButton>
      </template>
    </template>
  </TaskSurface>
</template>
