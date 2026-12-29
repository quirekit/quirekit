<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuireTaskPanel, QuireActionDirectory, QuireCalendar, QuireEmojiPicker, QuireButton, QuireIcon } from "@quirekit/ui/vue";
import { type MsfeEditor, type MsfeTarget, type SourceBlockSide } from "@quirekit/msfe-core";
import type { EditorState } from "@quirekit/cm-state";
import type { MdMentionSource } from "../../commands/types";
import { mdMentionSource } from "../../commands/portable";
import { createMdInsertionSession } from "../../workspace/blocks/insertion";
import type { MdBlockInsertionTarget, MdBlockInsertionRequest } from "../blocks/insertion/types";
import { insertionIconTone } from "./catalog";
import DestinationFields from "../dialogs/destination-fields.vue";
import MentionPicker from "../mentions/picker.vue";
import { mdEditorMessages } from "../messages";
import type { MdEditorLocale } from "../types";
import { useMdOverlayTarget } from "../overlays/context";
import "./styles.css";
const props = defineProps<{
  /** Original source owner. */ editor: MsfeEditor;
  /** Accepted immutable state for capability and conflict checks. */ state: EditorState;
  /** One product task request. */ open: boolean;
  /** Public control language. */ locale: MdEditorLocale;
  /** Real task opening element. */ anchorEl?: (() => HTMLElement | null) | undefined;
  /** Original block boundary for empty-line and adjacent insertions. */ target?: MdBlockInsertionTarget | undefined;
  /** Optional host mention capability. */ mentions?: MdMentionSource | undefined;
  /** Explicit initial page for the dock's image shortcut. */ initial?: string | undefined;
}>();
const emit = defineEmits<{
  /** Ends this unchanged or successfully committed task. */ "update:open": [value: boolean];
  /** Delegates an existing large workspace at the retained text target. */ action: [value: string, target: MsfeTarget];
  /** Delegates a large workspace at the retained block boundary. */ insert: [request: MdBlockInsertionRequest];
  /** Physical shell used by the document's scroll-margin owner. */ surface: [element: HTMLElement | null];
}>();
const text = computed(() => mdEditorMessages[props.locale]), portal = useMdOverlayTarget();
const page = ref(""), query = ref(""), url = ref(""), label = ref(""), title = ref(""), error = ref("");
const session = shallowRef<ReturnType<typeof createMdInsertionSession>>();
const anchor = computed(() => session.value?.anchor), side = ref<SourceBlockSide | "">("");
const task = ref<InstanceType<typeof QuireTaskPanel>>(), completed = ref(false), handoff = ref(false);
let pendingTask: (() => void) | undefined;
const directory = computed(() => { void props.state; return session.value?.directory(props.locale,!!props.mentions,side.value || undefined); });
const actions = computed(() => directory.value?.actions ?? []);
const matches = computed(() => directory.value?.matches(query.value));
const labels = computed(() => directory.value?.labels);
const adjacentReady = computed(() => directory.value?.adjacentReady);
const hint = computed(() => directory.value?.hint);
const heading = computed(() => page.value ? text.value[page.value as "image"] : side.value ? labels.value?.[side.value] ?? text.value.insert : text.value.insert);
watch(() => props.open, open => {
  release(); error.value = "";
  if (!open) return;
  pendingTask = undefined;
  completed.value = false; handoff.value = false; page.value = props.initial ?? ""; side.value = ""; query.value = ""; url.value = ""; label.value = ""; title.value = "";
  session.value = createMdInsertionSession(props.editor,props.target);
}, { immediate: true, flush: "sync" });
watch(() => props.state, () => { if (props.open && !session.value?.active()) emit("update:open", false); });
onBeforeUnmount(() => { pendingTask = undefined; release(); });
/** Releases captured source intent; never writes placeholders. */
function release(): void { session.value?.release(); session.value = undefined; }
/** @param value - User-selected boundary beside the original complete block. */
function chooseSide(value: SourceBlockSide): void {
  if (!session.value?.chooseSide(value)) { error.value = text.value.conflict; return; }
  side.value = value; query.value = ""; error.value = "";
}
/** Returns one task level without creating or moving source content. */
function back(): void {
  if (page.value) page.value = "";
  else { session.value?.chooseSide(); side.value = ""; query.value = ""; }
  error.value = "";
}
/** @param value - Canonical directory action. @param _query - Directory query, already consumed once by the shared search. @returns Installed matching action. */
function filter(value: { value: string }, _query: string): boolean { return !!matches.value?.has(value.value); }
/** @param reason - Localized command error, absent on success. @returns Whether the task may close. */
function finish(reason: "conflict" | "rejected" | "invalidUrl" | undefined): boolean {
  if (reason) { error.value = text.value[reason]; return false; }
  completed.value = true; task.value?.requestClose("action"); return true;
}
/** @param source - Picker result. @returns Whether the original target accepted it. */
function commit(source:string):boolean { return !!session.value && finish(session.value.commit(source)); }
/** @param value - Live installed action, checked again at the submission boundary. */
function activate(value: string): void {
  const owner = session.value;
  if (!owner || !actions.value.some(action => action.value === value && !action.disabled)) return;
  const action = owner.activate(value,props.locale,side.value || undefined);
  if (action.page !== undefined) { page.value = action.page; error.value = ""; return; }
  if ("result" in action) { finish(action.result); return; }
  const {selection:target,boundary} = action;
  handoff.value = true;
  if (value === "link") {
    // The closing animation still owns a dismissable layer. Wait for its public
    // physical release before mounting another modal, preserving the source target.
    const lifetime = owner.scope;
    pendingTask = () => {
      if (props.open || !handoff.value || props.editor.scope.disposed || lifetime !== props.editor.documentScope) return;
      if (boundary) emit("insert", { ...boundary, value }); else emit("action", value, target);
    };
    task.value?.requestClose("action");
    return;
  }
  if (boundary) emit("insert", { ...boundary, value }); else emit("action", value, target);
  task.value?.requestClose("action");
}
/** @param element - Physical shell ownership, including its complete exit animation. */
function surfaceChanged(element: HTMLElement | null): void {
  emit("surface", element);
  if (element || !pendingTask) return;
  const next = pendingTask; pendingTask = undefined;
  void nextTick(next);
}
/** Validates portable destination fields before one guarded write. */
function destination(): void {
  if (session.value) finish(session.value.image(url.value,label.value,title.value));
}
/** @param value - Public calendar date. */
function date(value: string | readonly string[] | null): void { if (typeof value === "string") commit(value); }
/** @returns Current source after a commit, otherwise the actual opening button. */
function finalFocus(): HTMLElement | null {
  const content = props.editor.element.querySelector<HTMLElement>('[contenteditable=true]');
  const entry = props.anchorEl?.();
  return completed.value ? content : entry?.matches("button") ? entry : entry?.querySelector("button") ?? content;
}
</script>
<template>
  <QuireTaskPanel ref="task" :open="open" :title="heading" presentation="bottom" max-height="min(76dvh, 640px)" :anchor-el="anchorEl ?? (() => editor.element)" :portal-target="portal" :can-go-back="!!page || !!side"
    :restore-focus="!handoff" :final-focus-el="finalFocus" @content-element-change="surfaceChanged" @update:open="emit('update:open', $event)" @back="back">
    <template v-if="!page && !side">
      <p v-if="hint" role="status" class="m-0 mb-qk-inline qk-type-helper text-qk-text-secondary">{{ hint }}</p>
      <div v-if="adjacentReady" class="md-insertion-boundaries qk-layout-field">
        <QuireButton v-for="location in (['before', 'after'] as const)" :key="location" variant="outline" class="md-insertion-boundary" @click="chooseSide(location)">
          <template #leading><QuireIcon :name="location === 'before' ? 'moveUp' : 'moveDown'" /></template>{{ labels?.[location] }}
        </QuireButton>
      </div>
    </template>
    <div v-show="!page" data-md-mobile-directory><QuireActionDirectory v-model:query="query" :actions="actions" layout="grid" searchable :search-placeholder="text.insertionSearch" :filter="filter" @activate="activate"><template #icon="{ action }"><QuireIcon v-if="action.icon" :name="action.icon" :size="20" :class="`md-insertion-icon--${insertionIconTone(action.value)}`" /></template></QuireActionDirectory></div>
    <QuireCalendar v-if="page === 'date'" :label="text.date" @update:model-value="date" />
    <QuireEmojiPicker v-else-if="page === 'emoji'" @select="commit($event.value)" />
    <MentionPicker v-else-if="page === 'mention' && mentions && anchor" :editor="editor" :anchor="anchor" :source="mentions" :locale="locale" :insert="item => { const source = mdMentionSource(item); return !!source && commit(source); }" />
    <DestinationFields v-else-if="page === 'image'" v-model:url="url" v-model:label="label" v-model:title="title" :image="true" :locale="locale" />
    <p v-if="error" role="alert" class="text-qk-danger-text">{{ error }}</p>
    <template v-if="page === 'image'" #footer><QuireButton color="primary" @click="destination">{{ text.confirm }}</QuireButton></template>
  </QuireTaskPanel>
</template>
