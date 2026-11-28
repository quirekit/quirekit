<script setup lang="ts">
import { computed } from "vue";
import { EditorUISearchPanel } from "@quirekit/editor-ui/vue/search";
import type { EditorUISearchCommand, EditorUISearchLabels, EditorUISearchResults } from "@quirekit/editor-ui/vue/search";
import type { QuireEditor } from "@quirekit/core";
import { getSearchPluginState, readSearchMatchSnippet } from "@quirekit/extension-search";
import { resolveClassicEditorText } from "@classic/localization";
import type { ClassicEditorLocale } from "@classic/types";
import { classicSearchText, formatClassicExcludedNotice, formatClassicReplaceAll, formatClassicSearchCount } from "./localization";
import type { ClassicSearchSession } from "./session";
import { useClassicSearchPanel } from "./use-panel";

/** Inputs for the search panel body. */
interface ClassicSearchPanelProps {
  /** Editor searched by this panel. */
  readonly editor: QuireEditor;
  /** Root-local session shared with triggers. */
  readonly session: ClassicSearchSession;
  /** Active product locale. */
  readonly locale: ClassicEditorLocale;
}

const props = defineProps<ClassicSearchPanelProps>();
const { state, snapshot, editable, committed, wholeWordAvailable, recommitIfActive, select, replaceAll } = useClassicSearchPanel(props.editor, props.session);

const labels = computed<EditorUISearchLabels>(() => Object.fromEntries((["find", "replace", "findPlaceholder", "replacePlaceholder", "replaceWith", "mode",
  "caseSensitive", "wholeWord", "ignoreWidth", "inSelection", "options", "results", "previous", "next", "replaceOne", "replaceAll"] as const)
  .map(key => [key, resolveClassicEditorText(classicSearchText[key], props.locale)])) as unknown as EditorUISearchLabels);
const status = computed(() => {
  const current = snapshot.value;
  if (!committed.value) return resolveClassicEditorText(classicSearchText.idle, props.locale);
  if (current.lastReplaceAll !== null) return formatClassicReplaceAll(props.locale, current.lastReplaceAll.replaced, current.lastReplaceAll.skipped);
  if (current.count === 0) return resolveClassicEditorText(classicSearchText.none, props.locale);
  return formatClassicSearchCount(props.locale, current.count, current.activeIndex);
});
const notice = computed(() => committed.value && snapshot.value.excludedCount > 0
  ? formatClassicExcludedNotice(props.locale, snapshot.value.excludedCount) : undefined);
const results = computed<EditorUISearchResults>(() => ({
  count: snapshot.value.count, activeIndex: snapshot.value.activeIndex, version: snapshot.value.version,
  read: (index, radius) => {
    const match = getSearchPluginState(props.editor.state.pm).matches[index];
    return match ? readSearchMatchSnippet(props.editor.state.pm.doc, match, radius) : undefined;
  }
}));

/** @param command - Navigation, replacement, or direct selection from the shared panel. */
function run(command: EditorUISearchCommand): void { select(command); }
</script>

<template>
  <EditorUISearchPanel :labels="labels" :state="state" :editable="editable" :status="status" :notice="notice" :committed="committed"
    :whole-word-available="wholeWordAvailable" :in-selection-available="state.scopeRange !== null" :results="results" legacy-class-prefix="qk-classic-search"
    @select="run" @replace-all="replaceAll" @option-change="recommitIfActive" />
</template>
