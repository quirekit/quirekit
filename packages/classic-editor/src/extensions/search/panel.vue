<script setup lang="ts">
import { computed } from "vue";
import { EditorUISearchPanel } from "@quirekit/editor-ui/vue/search";
import type { EditorUISearchCommand, EditorUISearchResults } from "@quirekit/editor-ui/vue/search";
import type { QuireEditor } from "@quirekit/core";
import { getSearchPluginState, readSearchMatchSnippet } from "@quirekit/extension-search";
import type { ClassicEditorLocale } from "@classic/types";
import { documentSearchFeedback, documentSearchLabels } from "@quirekit/editor-ui/controls";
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

const labels = computed(() => documentSearchLabels(props.locale));
const feedback = computed(() => documentSearchFeedback(props.locale, snapshot.value, committed.value));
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
  <EditorUISearchPanel :labels="labels" :state="state" :editable="editable" :status="feedback.status" :notice="feedback.notice" :committed="committed"
    :whole-word-available="wholeWordAvailable" :in-selection-available="state.scopeRange !== null" :results="results" legacy-class-prefix="qk-classic-search"
    @select="run" @replace-all="replaceAll" @option-change="recommitIfActive" />
</template>
