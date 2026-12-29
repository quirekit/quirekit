<script setup lang="ts">
import { type TextDiagramLanguage } from "@quirekit/text-diagram";
import { computed, defineAsyncComponent, onBeforeUnmount, ref, useId } from "vue";
import { QuireField, QuireTextarea, QuireButton } from "@quirekit/ui/vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MathDocument } from "@quirekit/math";
import type { EditorState } from "@quirekit/cm-state";
import { restoreMdInput } from "../../workspace/view";
import { mdDestinationStatus, saveMdDestination, saveMdFormula } from "../../workspace/draft";
import { commitMdPreview } from "./intent";
import DestinationFields from "./destination-fields.vue";
import LinkEditor from "./link.vue";
import TaskSurface from "./surface.vue";
import type { MdDialogIntent } from "./types";
import type { MdEditorLocale } from "../types";
import { mdEditorMessages } from "../messages";
import { mdDiagramLanguages, mdDiagramRequest } from "../../workspace/diagram";
import { uploadMdDialogImage, mdUploadImageTypes } from "../../images/source";
import type { MdImageStorage } from "../../images/types";
import type { MdDocumentLinkSource } from "../../commands/types";

const DiagramPanel = defineAsyncComponent(async () => {
  await import("@quirekit/text-diagram-editor/styles.css");
  return (await import("@quirekit/text-diagram-editor/vue")).TextDiagramEditor;
});
const MathPanel = defineAsyncComponent(async () => {
  await import("@quirekit/math-ui/styles.css");
  return (await import("@quirekit/math-ui")).MathAuthoringPanel;
});
const diagramPanel = ref<InstanceType<typeof DiagramPanel>>();
const props = defineProps<{
  /** Source owner, independent of the mounted preview. */ editor: MsfeEditor;
  /** Accepted state drives permission/conflict feedback only while this dialog is open. */ state: EditorState;
  /** Retained source identity and initial draft. */ intent: MdDialogIntent;
  /** Shared control locale. */ locale: MdEditorLocale;
  /** Host image storage; shows the local upload action for images. */ images?: MdImageStorage | undefined;
  /** Host documents; links can be chosen by searching document titles. */ documents?: MdDocumentLinkSource | undefined;
}>();
const emit = defineEmits<{ /** Draft ended; parent clears the dialog. */ close: [] }>();
const text = computed(() => mdEditorMessages[props.locale]);
const body = ref(props.intent.body), url = ref(props.intent.url), label = ref(props.intent.label), title = ref(props.intent.title);
const error = ref(""), surface = ref<HTMLElement>(), formId = useId();
const math = props.intent.kind === "inlineMath" || props.intent.kind === "displayMath";
const diagram = props.intent.kind === "mermaid" || props.intent.kind === "textDiagram";
const languages = computed(() => mdDiagramLanguages(props.state));
const diagramRequest = diagram ? mdDiagramRequest(props.editor, props.intent) : undefined;
const destination = props.intent.kind === "image" || props.intent.kind === "link";
const invalid = computed(() => { void props.state; return props.editor.state.readOnly || !props.intent.anchor.target(); });
const canSubmit = computed(() => {
  void props.state;
  return destination ? mdDestinationStatus(props.editor,props.intent,url.value,label.value,title.value).canSubmit : !invalid.value;
});
const dialogTitle = computed(() => text.value[props.intent.kind]);
const uploading = ref(false), fileInput = ref<HTMLInputElement>();
const uploads = new AbortController();
onBeforeUnmount(() => { props.intent.anchor.release(); uploads.abort(); });

/** @param event - Native file choice; the stored address fills the URL field for the user to confirm. */
async function upload(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement, file = input.files?.[0];
  input.value = "";
  if (!file || !props.images || uploading.value) return;
  uploading.value = true; error.value = "";
  try {
    const result = await uploadMdDialogImage(props.images, file, uploads.signal);
    if (uploads.signal.aborted) return;
    url.value = result.url;
    if (!label.value.trim()) label.value = result.label;
  } catch { if (!uploads.signal.aborted) error.value = text.value.uploadImageFailed; }
  finally { uploading.value = false; }
}

/** Preserve native document focus after the public overlay has closed. */
function close(): void { emit("close"); restoreMdInput(props.editor); }
/** @param source - Validated formula/diagram draft. @param language - Explicit diagram grammar. @returns Whether one host transaction was accepted. */
function saveBody(source: string, language: TextDiagramLanguage = "mermaid"): boolean {
  if (!props.intent.anchor.target() || props.editor.state.readOnly) { error.value = text.value.conflict; return false; }
  const accepted = commitMdPreview(props.editor, props.intent, source, language);
  if (!accepted) error.value = text.value.rejected;
  return accepted;
}
/** @param document - Formula editor's validated exact LaTeX. @returns True only after the Markdown transaction succeeds. */
function commitMath(document: MathDocument): boolean {
  const reason = saveMdFormula(props.editor, props.intent, document.latex);
  error.value = reason ? text.value[reason] : "";
  return !reason;
}
/** Commit destination or source fields without allowing a stale dialog to overwrite newer text. */
function submit(): void {
  error.value = "";
  if (!destination) {
    if (!body.value.trim() || props.intent.kind === "mermaid" && /^\s*`{3,}/mu.test(body.value)) { error.value = text.value.invalidBody; return; }
    if (saveBody(body.value)) close();
    return;
  }
  const reason = saveMdDestination(props.editor, props.intent, url.value, label.value, title.value);
  if (reason) error.value = text.value[reason]; else close();
}
</script>
<template>
  <LinkEditor v-if="intent.kind === 'link'" :editor="editor" :state="state" :intent="intent" :locale="locale" :documents="documents" @close="close" />
  <TaskSurface v-else :owner="editor.element" :title="dialogTitle" :workspace="math || diagram" :size="diagram ? 'max' : math ? 'large' : destination ? 'small' : 'medium'" :height="math || diagram ? undefined : 'auto'"
    :error="invalid ? text.conflict : error" @escape="diagramPanel?.handleEscape($event)" @close="close">
      <div ref="surface" class="flex flex-col gap-qk-group" :class="{ 'h-full min-h-0': diagram }">
        <MathPanel v-if="math" :latex="intent.body" :commit="commitMath" :locale="locale" :popup-target="surface" autofocus @committed="close" @cancel="close" />
        <DiagramPanel v-else-if="diagramRequest" ref="diagramPanel" :request="diagramRequest" :owner-document="editor.element.ownerDocument" :locale="locale" :languages="languages" :title-editable="false" @saved="close" @cancel="close" />
        <form v-else-if="destination" :id="formId" @submit.prevent="submit">
          <DestinationFields v-model:url="url" v-model:label="label" v-model:title="title" :image="intent.kind === 'image'" :locale="locale" :documents="documents" />
          <div v-if="intent.kind === 'image' && images" class="mt-qk-group">
            <input ref="fileInput" type="file" class="hidden" :accept="mdUploadImageTypes.join(',')" @change="upload">
            <QuireButton variant="outline" :busy="uploading" :disabled="invalid" @click="fileInput?.click()">
              {{ uploading ? text.uploadingImage : text.uploadImage }}
            </QuireButton>
          </div>
        </form>
        <template v-else>
          <QuireField :label="text.diagramSource" width="100%" required>
            <template #default="{ controlProps }"><QuireTextarea v-bind="controlProps" v-model="body" :rows="10" width="100%" /></template>
          </QuireField>
        </template>
      </div>
      <template v-if="!math && !diagram" #footer>
        <QuireButton variant="text" @click="close">{{ text.cancel }}</QuireButton>
        <QuireButton :type="destination ? 'submit' : 'button'" :form="destination ? formId : undefined" :disabled="!canSubmit || uploading" color="primary" @click="!destination && submit()">{{ text.confirm }}</QuireButton>
      </template>
  </TaskSurface>
</template>
