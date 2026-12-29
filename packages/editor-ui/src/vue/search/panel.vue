<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { QuireButton, QuireCheckbox, QuireIcon, QuireIconButton, QuireInput, QuireSegmented } from "@quirekit/ui/vue";
import EditorUISearchResultList from "./result-list.vue";
import type { EditorUISearchCommand, EditorUISearchPanelProps } from "./types";
import { editorSearchMode, editorSearchModes, editorSearchKey, editorSearchOptions, editorSearchPart } from "../../controls/search/window";
import "./styles.css";

const props = withDefaults(defineProps<EditorUISearchPanelProps>(), { autoFocus: true, ignoreWidthAvailable: true });
const emit = defineEmits<{
  /** Moves or replaces the current match. */ select: [command: EditorUISearchCommand];
  /** Replaces every match. */ replaceAll: [];
  /** A matching option changed; the host re-runs an active search. */ optionChange: [];
}>();
const findField = ref<HTMLElement>();
/** @param suffix - Element suffix such as `__field`. @returns Shared class plus the product's existing class. */
const part = (suffix = "") => editorSearchPart(props.legacyClassPrefix,suffix);
const options = computed(() => editorSearchOptions(props));
const modeItems = computed(() => editorSearchModes(props.labels));
const replace = computed(() => editorSearchMode(props.editable, props.state.mode) === "replace");

/** Enter navigates forward and Shift+Enter backward; composition keeps Enter for the IME. @param event - Query key event. */
function handleQueryKeydown(event: KeyboardEvent): void {
  const kind = editorSearchKey(event);
  if (kind && !props.navigationDisabled) emit("select", {kind});
}

/** @param key - Option to update. @param checked - Checkbox state. */
function setOption(key: "caseSensitive" | "wholeWord" | "ignoreWidth" | "inSelection", checked: boolean | "indeterminate" | undefined): void {
  props.state[key] = checked === true;
  emit("optionChange");
}

/** @param mode - Requested mode from the segmented control. */
function setMode(mode: string | null | undefined): void {
  if (mode) props.state.mode = editorSearchMode(props.editable, mode);
}

/** Focuses and selects the find input for a fresh trigger. */
async function focusQuery(): Promise<void> {
  await nextTick();
  const input = findField.value?.querySelector("input");
  input?.focus({ preventScroll: true });
  input?.select();
}

watch(() => props.state.focusRequest, focusQuery);
watch(() => [props.editable, props.state.mode], () => {
  const mode = editorSearchMode(props.editable, props.state.mode);
  if (props.state.mode !== mode) props.state.mode = mode;
}, { immediate: true });
onMounted(() => { if (props.autoFocus) void focusQuery(); });
</script>

<template>
  <div :class="part()">
    <QuireSegmented v-if="editable" equal size="sm" :label="labels.mode" :items="modeItems" :model-value="state.mode" @update:model-value="setMode" />
    <div ref="findField" :class="part('__field')">
      <QuireInput width="100%" size="sm" clearable :type="findInputType ?? 'text'"
        v-bind="findMaxLength === undefined ? {} : { maxlength: findMaxLength }"
        :aria-label="labels.find" :placeholder="labels.findPlaceholder"
        :model-value="state.findText" @update:model-value="state.findText = $event" @keydown="handleQueryKeydown" />
    </div>
    <QuireInput v-if="replace" width="100%" size="sm" :aria-label="labels.replaceWith" :placeholder="labels.replacePlaceholder"
      :model-value="state.replaceText" @update:model-value="state.replaceText = $event" />
    <div :class="part('__options')" role="group" :aria-label="labels.options">
      <QuireCheckbox v-for="option in options" :key="option.key" size="sm" :label="option.label"
        :disabled="option.disabled" :checked="option.checked" @update:checked="setOption(option.key,$event)" />
    </div>
    <slot name="options" />
    <div :class="part('__navigation')">
      <p :class="part('__status')" role="status" aria-live="polite">{{ status }}</p>
      <QuireIconButton size="sm" :label="labels.previous" :title="labels.previous" :disabled="navigationDisabled || state.findText.length === 0"
        @click="emit('select', { kind: 'previous' })"><QuireIcon name="chevronUp" :size="16" /></QuireIconButton>
      <QuireIconButton size="sm" :label="labels.next" :title="labels.next" :disabled="navigationDisabled || state.findText.length === 0"
        @click="emit('select', { kind: 'next' })"><QuireIcon name="chevronDown" :size="16" /></QuireIconButton>
    </div>
    <p v-if="notice" :class="part('__notice')">{{ notice }}</p>
    <div v-if="replace" :class="part('__actions')">
      <QuireButton variant="soft" size="sm" :disabled="replaceDisabled || state.findText.length === 0"
        @click="emit('select', { kind: 'replace' })">{{ labels.replaceOne }}</QuireButton>
      <QuireButton color="primary" variant="solid" size="sm" :disabled="replaceAllDisabled || state.findText.length === 0"
        @click="emit('replaceAll')">{{ labels.replaceAll }}</QuireButton>
    </div>
    <EditorUISearchResultList v-if="committed" :results="results" :label="labels.results" :legacy-class-prefix="legacyClassPrefix" @select="emit('select', { kind: 'index', index: $event })" />
  </div>
</template>
