<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { QuireButton, QuireCheckbox, QuireIcon, QuireIconButton, QuireInput, QuireSegmented } from "@quirekit/ui/vue";
import EditorUISearchResultList from "./result-list.vue";
import type { EditorUISearchCommand, EditorUISearchPanelProps } from "./types";

const props = withDefaults(defineProps<EditorUISearchPanelProps>(), { ignoreWidthAvailable: true });
const emit = defineEmits<{
  /** Moves or replaces the current match. */ select: [command: EditorUISearchCommand];
  /** Replaces every match. */ replaceAll: [];
  /** A matching option changed; the host re-runs an active search. */ optionChange: [];
}>();
const findField = ref<HTMLElement>();
/** @param suffix - Element suffix such as `__field`. @returns Shared class plus the product's existing class. */
const part = (suffix = ""): string => props.legacyClassPrefix ? `qk-editor-search${suffix} ${props.legacyClassPrefix}${suffix}` : `qk-editor-search${suffix}`;
const modeItems = computed(() => [
  { value: "find", label: props.labels.find },
  { value: "replace", label: props.labels.replace, disabled: !props.editable }
]);

/** Enter navigates forward and Shift+Enter backward; composition keeps Enter for the IME. @param event - Query key event. */
function handleQueryKeydown(event: KeyboardEvent): void {
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  emit("select", { kind: event.shiftKey ? "previous" : "next" });
}

/** @param key - Option to update. @param checked - Checkbox state. */
function setOption(key: "caseSensitive" | "wholeWord" | "ignoreWidth" | "inSelection", checked: boolean | "indeterminate" | undefined): void {
  props.state[key] = checked === true;
  emit("optionChange");
}

/** @param mode - Requested mode from the segmented control. */
function setMode(mode: string | null | undefined): void {
  if (mode === "find" || mode === "replace") props.state.mode = mode;
}

/** Focuses and selects the find input for a fresh trigger. */
async function focusQuery(): Promise<void> {
  await nextTick();
  const input = findField.value?.querySelector("input");
  input?.focus({ preventScroll: true });
  input?.select();
}

watch(() => props.state.focusRequest, focusQuery);
watch(() => props.editable, editable => { if (!editable) props.state.mode = "find"; });
onMounted(focusQuery);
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
    <QuireInput v-if="state.mode === 'replace'" width="100%" size="sm" :aria-label="labels.replaceWith" :placeholder="labels.replacePlaceholder"
      :model-value="state.replaceText" @update:model-value="state.replaceText = $event" />
    <div :class="part('__options')" role="group" :aria-label="labels.options">
      <QuireCheckbox size="sm" :label="labels.caseSensitive" :checked="state.caseSensitive" @update:checked="setOption('caseSensitive', $event)" />
      <QuireCheckbox size="sm" :label="labels.wholeWord" :disabled="!wholeWordAvailable" :checked="state.wholeWord && wholeWordAvailable"
        @update:checked="setOption('wholeWord', $event)" />
      <QuireCheckbox v-if="ignoreWidthAvailable !== false" size="sm" :label="labels.ignoreWidth" :checked="state.ignoreWidth" @update:checked="setOption('ignoreWidth', $event)" />
      <QuireCheckbox v-if="inSelectionAvailable" size="sm" :label="labels.inSelection" :checked="state.inSelection"
        @update:checked="setOption('inSelection', $event)" />
    </div>
    <div :class="part('__navigation')">
      <p :class="part('__status')" role="status" aria-live="polite">{{ status }}</p>
      <QuireIconButton size="sm" :label="labels.previous" :title="labels.previous" :disabled="navigationDisabled || state.findText.length === 0"
        @click="emit('select', { kind: 'previous' })"><QuireIcon name="chevronUp" :size="16" /></QuireIconButton>
      <QuireIconButton size="sm" :label="labels.next" :title="labels.next" :disabled="navigationDisabled || state.findText.length === 0"
        @click="emit('select', { kind: 'next' })"><QuireIcon name="chevronDown" :size="16" /></QuireIconButton>
    </div>
    <p v-if="notice" :class="part('__notice')">{{ notice }}</p>
    <div v-if="state.mode === 'replace'" :class="part('__actions')">
      <QuireButton variant="soft" size="sm" :disabled="replaceDisabled || state.findText.length === 0"
        @click="emit('select', { kind: 'replace' })">{{ labels.replaceOne }}</QuireButton>
      <QuireButton color="primary" variant="solid" size="sm" :disabled="replaceAllDisabled || state.findText.length === 0"
        @click="emit('replaceAll')">{{ labels.replaceAll }}</QuireButton>
    </div>
    <EditorUISearchResultList v-if="committed" :results="results" :label="labels.results" :legacy-class-prefix="legacyClassPrefix" @select="emit('select', { kind: 'index', index: $event })" />
  </div>
</template>

<style scoped>
.qk-editor-search { display: grid; gap: var(--qk-space-surface-compact); padding: var(--qk-space-surface-compact); }
.qk-editor-search__options { display: flex; flex-wrap: wrap; gap: var(--qk-space-inline) var(--qk-space-surface-compact); }
.qk-editor-search__navigation { display: flex; align-items: center; gap: var(--qk-space-inline); }
.qk-editor-search__status { flex: 1; min-width: 0; margin: 0; color: var(--qk-color-text-secondary); font-size: var(--qk-type-helper-font-size); }
.qk-editor-search__notice { margin: 0; color: var(--qk-color-text-secondary); font-size: var(--qk-type-helper-font-size); }
.qk-editor-search__actions { display: flex; justify-content: flex-end; gap: var(--qk-space-inline); }
</style>
