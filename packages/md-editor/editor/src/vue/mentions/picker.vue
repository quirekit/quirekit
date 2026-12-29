<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { QuireInput, QuireIcon, QuireListbox, QuireButton } from "@quirekit/ui/vue";
import { createMdPeoplePicker, insertMdChoice, mdPeopleLabels, mdPeopleItems, startMdPeoplePicker } from "./controller";
import type { MsfeEditor, SourceAnchor } from "@quirekit/msfe-core";
import type { MdMention, MdMentionSource } from "../../commands/types";
import type { MdEditorLocale } from "../types";
import { mdEditorMessages } from "../messages";

const props = defineProps<{
  /** Canonical source owner. */ editor: MsfeEditor;
  /** Anchor captured before the picker opened. Owned by the surface. */ anchor: SourceAnchor;
  /** Cancellable host contact source. */ source: MdMentionSource;
  /** Localized controls. */ locale: MdEditorLocale;
  /** Optional adjacent insertion using the same provider and validation lifecycle. */ insert?: (item: MdMention) => boolean;
  /** `document` searches host documents and inserts a Markdown link instead of a mention. */ kind?: "mention" | "document" | undefined;
}>();
const emit = defineEmits<{ /** The source transaction completed. */ inserted: [] }>();
const query = ref(""), error = ref(""), composing = ref(false), root = ref<HTMLElement>();
const text = computed(() => mdEditorMessages[props.locale]);
const documents = computed(() => props.kind === "document");
const labels = computed(() => mdPeopleLabels(text.value,documents.value));
// The public surface owns dismissal and focus. The shared controller owns request
// correlation and aborts; no provider may directly mutate a document.
const controller = createMdPeoplePicker(() => props.source);
const state = shallowRef(controller.state);
const unsubscribe = controller.subscribe(value => { state.value = value; });
const stop = props.editor.subscribeState({ select: next => next, change() {
  if (props.editor.state.readOnly || !props.anchor.target()) { controller.cancel(); error.value = text.value.conflict; }
} });
const items = computed(() => mdPeopleItems(state.value));
/** Begins or retries the current query at the original source anchor. */
function start(): void {
  error.value = startMdPeoplePicker(controller, props.editor, props.anchor, query.value) ? "" : text.value.conflict;
}
onMounted(start);
onBeforeUnmount(() => { unsubscribe(); stop(); controller.destroy(); });
watch(query, value => { if (!composing.value) controller.updateQuery(value); });
watch(() => props.source, () => { if (!composing.value) start(); });
/** @param value - Browser composition ownership; preedit never sends provider requests. */
function composition(value: boolean): void {
  composing.value = value; controller.setComposing(value);
  if (!value) void nextTick(start);
}
/** @param id - Explicit activation from the public listbox. */
function choose(id: string): void {
  const item = state.value.results.find(row => row.result.id === id)?.result.action;
  const target = props.anchor.target();
  if (!item || !target) { error.value = text.value.conflict; return; }
  if (!(props.insert ? props.insert(item) : insertMdChoice(props.editor, props.anchor, item, documents.value))) {
    error.value = text.value.conflict; return;
  }
  controller.cancel(); emit("inserted");
}
/** @param event - Search field navigation; the public listbox owns movement after entry. */
function enterResults(event: KeyboardEvent): void {
  if (event.key !== "ArrowDown" || composing.value || !items.value.length) return;
  event.preventDefault(); root.value?.querySelector<HTMLElement>('[role="listbox"]')?.focus();
}
</script>
<template>
  <div ref="root" class="w-[320px] max-w-full flex flex-col gap-qk-inline p-qk-surface" @keydown.stop>
    <QuireInput v-model="query" width="100%" :aria-label="labels.search" :placeholder="labels.search" autofocus
      @keydown="enterResults" @compositionstart="composition(true)" @compositionend="composition(false)">
      <template #leading><QuireIcon name="search" /></template>
    </QuireInput>
    <p v-if="error" role="alert" class="m-0 text-qk-helper text-qk-text-secondary">{{ error }}</p>
    <p v-else-if="state.phase === 'loading'" role="status" class="m-0 py-qk-surface text-qk-helper">{{ labels.loading }}</p>
    <div v-else-if="state.phase === 'error'" class="flex flex-col gap-qk-inline">
      <p role="status" class="m-0 text-qk-helper">{{ labels.failed }}</p>
      <QuireButton variant="outline" size="sm" @click="start">{{ text.retryPeople }}</QuireButton>
    </div>
    <QuireListbox v-else :label="labels.title" hide-label :items="items" @select="choose"><template #empty>{{ labels.empty }}</template></QuireListbox>
  </div>
</template>
