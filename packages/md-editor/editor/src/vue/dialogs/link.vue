<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { QuireButton } from "@quirekit/ui/vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { EditorState } from "@quirekit/cm-state";
import { mdDestinationStatus, saveMdDestination } from "../../workspace/draft";
import { removeMdLink } from "../../commands/destination";
import type { MdDocumentLinkSource } from "../../commands/types";
import type { MdEditorLocale } from "../types";
import { mdEditorMessages } from "../messages";
import type { MdDialogIntent } from "./types";
import TaskSurface from "./surface.vue";
import DestinationFields from "./destination-fields.vue";
import "./link.css";

const props = defineProps<{
  /** Canonical source and command owner. */ editor: MsfeEditor;
  /** Accepted state invalidates only the captured target and permissions. */ state: EditorState;
  /** Original mapped source and initial fields. */ intent: MdDialogIntent;
  /** Product control language. */ locale: MdEditorLocale;
  /** Optional host document suggestions, producing ordinary Markdown addresses. */ documents?: MdDocumentLinkSource | undefined;
}>();
const emit = defineEmits<{ /** Cancelled or committed; the owner releases the anchor and restores focus. */ close: [] }>();
const text = computed(() => mdEditorMessages[props.locale]);
const url = ref(props.intent.url), label = ref(props.intent.label), title = ref(props.intent.title), error = ref("");
const formId = useId(), addressId = `${formId}-address`;
const status = computed(() => {
  void props.state;
  return mdDestinationStatus(props.editor,props.intent,url.value,label.value,title.value);
});
/** @returns This instance's actual address input after the task is mounted. */
function initialFocus(): HTMLElement | null { return props.editor.element.ownerDocument.getElementById(addressId); }
/** Validates and applies one mapped source edit, preserving an unchanged label verbatim. */
function submit(): void {
  if (!status.value.canSubmit) return;
  const reason = saveMdDestination(props.editor, props.intent, url.value, label.value, title.value);
  if (reason) error.value = text.value[reason]; else emit("close");
}
/** Removes only this link's wrapper; formatted content and shared definitions remain intact. */
function remove(): void {
  const target = props.intent.anchor.target();
  if (!target || status.value.unavailable) { error.value = text.value.conflict; return; }
  if (props.editor.run(removeMdLink(), target).ok) emit("close"); else error.value = text.value.rejected;
}
</script>
<template>
  <TaskSurface :owner="editor.element" :title="intent.existing ? text.editLink : text.insertLink" :initial-focus="initialFocus"
    :size="documents ? 'medium' : 'small'" height="auto"
    :error="status.unavailable ? text.conflict : error" @close="emit('close')">
    <form :id="formId" novalidate @submit.prevent="submit">
      <DestinationFields v-model:url="url" v-model:label="label" v-model:title="title" :image="false" :locale="locale" :documents="documents"
        :address-id="addressId" :invalid-url="status.invalidUrl" :invalid-label="status.invalidLabel" :show-label="intent.editableLabel !== false"
        :label-hint="intent.existing ? text.preserveLinkText : text.linkSelection" />
    </form>
    <template #footer>
      <div class="md-link-actions qk-layout-row">
        <QuireButton v-if="intent.existing" variant="text" :disabled="status.unavailable" @click="remove">{{ text.removeLink }}</QuireButton>
        <span class="md-link-actions__spacer" />
        <QuireButton variant="text" @click="emit('close')">{{ text.cancel }}</QuireButton>
        <QuireButton type="submit" :form="formId" color="primary" variant="solid" :disabled="!status.canSubmit">{{ intent.existing ? text.apply : text.insert }}</QuireButton>
      </div>
    </template>
  </TaskSurface>
</template>
