<script setup lang="ts">
import { computed, ref, shallowRef, toRef, watch } from "vue";
import {
  QuireButton,
  QuireDialogContent,
  QuireDialogRoot,
  QuireDialogTrigger,
  QuireIcon,
  QuireIconButton
} from "@quirekit/ui/vue";
import {
  formatDocumentServiceFeedbackForClipboard,
  locateDocumentServiceFeedbackItem,
  useClassicEditorDocumentServiceFeedback
} from "../document-service-feedback";
import { useClassicEditorDocumentServices } from "../composables/use/document-services";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../types";
import TaskFeedbackHost from "./task-feedback/task-feedback-host.vue";

/** Inputs for the in-flow operation feedback. */
interface ClassicEditorDocumentServiceFeedbackProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
  /** Product root emitting file and operation events. */
  readonly root: HTMLElement | undefined;
  /** Optional host in the status bar for quiet outcomes. */
  readonly statusHost?: HTMLElement | null | undefined;
}

const props = defineProps<ClassicEditorDocumentServiceFeedbackProps>();
const model = toRef(props, "model");
const root = toRef(props, "root");
const { message } = useClassicEditorShellContributions(model);
const { execute } = useClassicEditorDocumentServices(model);
const { feedback, dismiss } = useClassicEditorDocumentServiceFeedback(model, root);
const detailsOpen = ref(false);
const copyResult = ref<"copied" | "failed" | null>(null);
const sourceDocument = shallowRef(props.model.context?.editor.state.doc);
const location = ref<number>();
const notice = ref<HTMLElement>();

const atStatusBar = computed(() => props.statusHost != null
  && feedback.value?.tone !== "warning" && feedback.value?.tone !== "error");
const hasResult = computed(() => {
  const current = feedback.value;
  return current !== null && (current.issues.length > 0
    || (current.tone === "error" || current.tone === "warning") && current.items.length > 0);
});
const dismissible = computed(() => feedback.value?.tone === "warning" || feedback.value?.tone === "error"
  || feedback.value?.tone === "info" && hasResult.value);
const announcement = computed(() => feedback.value?.tone === "error" ? "" : feedback.value?.title ?? "");
const iconName = computed(() => ({
  progress: "loaderCircle", success: "circleCheck", info: "circleInfo",
  warning: "triangleAlert", error: "circleX"
})[feedback.value?.tone ?? "info"]);
const copyLabel = computed(() => message(copyResult.value === "copied" ? "documentDiagnosticCopied"
  : copyResult.value === "failed" ? "documentDiagnosticCopyFailed" : "documentCopyTechnicalReport"));

watch(feedback, () => {
  detailsOpen.value = false;
  copyResult.value = null;
  location.value = undefined;
  sourceDocument.value = props.model.context?.editor.state.doc;
}, { flush: "sync" });

/** Returns focus to the document when the notice owns it at dismissal. */
function dismissNotice(): void {
  if (notice.value?.contains(props.root?.ownerDocument.activeElement ?? null)) {
    props.model.context?.editor.commands.focus(undefined, { scrollIntoView: false });
  }
  dismiss();
}

/** Starts recovery through the same file selection or export action as the menu. */
function recover(): void {
  const contribution = feedback.value?.recovery;
  if (contribution !== undefined) void execute(contribution);
}

/** Copies only the report the user is currently reading. */
async function copyReport(): Promise<void> {
  const current = feedback.value;
  if (current === null) return;
  try {
    const clipboard = props.root?.ownerDocument.defaultView?.navigator.clipboard;
    if (clipboard === undefined) throw new Error("Clipboard is unavailable.");
    await clipboard.writeText(formatDocumentServiceFeedbackForClipboard(current));
    if (feedback.value === current && detailsOpen.value) copyResult.value = "copied";
  } catch {
    if (feedback.value === current && detailsOpen.value) copyResult.value = "failed";
  }
}

/** @param position - First admitted location in one result category. */
function requestLocation(position: number): void {
  location.value = position;
  detailsOpen.value = false;
}

/** Reveals a reported position after the dialog releases focus. */
function revealLocation(): void {
  const position = location.value;
  location.value = undefined;
  const editor = props.model.context?.editor;
  if (position !== undefined && editor?.state.doc === sourceDocument.value) {
    locateDocumentServiceFeedbackItem(editor, position);
  }
}
</script>

<template>
  <span class="qk-classic-editor__sr-only" role="status" :aria-label="message('documentOperationStatus')"
    aria-live="polite" aria-atomic="true">{{ announcement }}</span>
  <QuireDialogRoot v-if="feedback !== null" v-model:open="detailsOpen"
    :restore-focus="location === undefined" @exit-complete="revealLocation">
    <Teleport :to="statusHost ?? 'body'" :disabled="!atStatusBar">
      <section ref="notice"
        class="qk-classic-editor__operation-notice qk-classic-editor__document-service-feedback"
        :data-tone="feedback.tone"
        :data-placement="atStatusBar ? 'status' : 'inline'"
        :data-qk-operation-status="atStatusBar ? '' : undefined"
      >
        <QuireIcon class="qk-classic-editor__operation-notice-icon" :name="iconName" :size="16" aria-hidden="true" />
        <div class="qk-classic-editor__operation-notice-body" :role="feedback.tone === 'error' ? 'alert' : undefined">
          <div class="qk-classic-editor__operation-notice-heading">
            <strong>{{ feedback.title }}</strong>
            <span v-if="feedback.summary !== undefined" class="qk-classic-editor__operation-notice-file"
              :title="feedback.summary">{{ feedback.summary }}</span>
          </div>
          <p v-if="feedback.description !== undefined">{{ feedback.description }}</p>
        </div>
        <div v-if="hasResult || feedback.recovery || dismissible" class="qk-classic-editor__operation-notice-actions">
          <QuireButton v-if="feedback.recovery" size="xs" variant="outline" @click="recover">
            {{ message(feedback.operation === "export" ? "documentRetryExport" : "documentChooseFileAgain") }}
          </QuireButton>
          <QuireDialogTrigger v-if="hasResult" as-child>
            <QuireButton size="xs" variant="text">{{ message("documentReviewResult") }}</QuireButton>
          </QuireDialogTrigger>
          <QuireIconButton v-if="dismissible" size="xs" variant="text" :label="message('close')" @click="dismissNotice">
            <QuireIcon name="close" :size="16" />
          </QuireIconButton>
        </div>
      </section>
    </Teleport>
    <QuireDialogContent v-if="hasResult" :title="message('documentOperationResult')"
      v-bind="feedback.summary === undefined ? {} : { description: feedback.summary }"
      :portal-target="root?.ownerDocument.body ?? 'body'"
      size="medium" class="qk-classic-editor__document-service-result">
      <ul v-if="feedback.issues.length > 0" class="qk-classic-editor__document-service-impacts">
        <li v-for="issue in feedback.issues" :key="issue.impact">
          <div>
            <strong>{{ issue.title }}</strong>
            <p>{{ issue.description }}</p>
          </div>
          <QuireButton v-if="issue.position !== undefined && sourceDocument === model.context?.editor.state.doc"
            size="sm" variant="text" @click="requestLocation(issue.position)">
            {{ message("documentDiagnosticLocate") }}
          </QuireButton>
        </li>
      </ul>
      <p v-else class="qk-classic-editor__document-service-result-message">{{ feedback.description ?? feedback.title }}</p>
      <template #footer>
        <QuireButton v-if="feedback.items.length > 0" size="sm" variant="outline"
          aria-live="polite" @click="copyReport">{{ copyLabel }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
  <TaskFeedbackHost :model="model" />
</template>
