<script setup lang="ts">
import { computed, watch } from "vue";
import { EditorUIFloatingPanel } from "@quirekit/editor-ui/vue/floating-panel";
import { EditorUISearchPanel } from "@quirekit/editor-ui/vue/search";
import { QuireButton, QuireCheckbox } from "@quirekit/ui/vue";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindSearchFeedback, mindSearchFieldName, mindSearchLabels, mindSearchResults, mindSearchScopes, type MindSearchScope, type MindSearchState } from "../../ui/search";
import type { createMindSearch } from "../../ui/search";
import { useMindEditorMessages } from "../messages";

const props = defineProps<{
  /** Reactive find bar state. */ readonly search: MindSearchState;
  /** Commands over the workspace editor. */ readonly actions: ReturnType<typeof createMindSearch>;
  /** Live editor state. */ readonly state: MindMapEditorState;
  /** Workspace root that owns the floating card. */ readonly root: HTMLElement;
  /** Canvas the card stays inside. */ readonly viewport: HTMLElement | null;
}>();
const { t, locale } = useMindEditorMessages();
const labels = computed(() => mindSearchLabels(locale.value, t));
const feedback = computed(() => mindSearchFeedback(props.search, locale.value, t));
const results = computed(() => mindSearchResults(props.search, t));
const editable = computed(() => !props.state.readOnly);

// The card mounts on open, after the shared panel's focus request: focus it before a closing menu restores its own focus.
watch(() => props.search.focusRequest, () => {
  const input = props.root.querySelector<HTMLInputElement>(".qk-mind-search input[type=text]");
  if (input && document.activeElement !== input) { input.focus({ preventScroll: true }); input.select(); }
}, { flush: "post" });

/** @param scope - Optional field. @param checked - Whether it is searched. */
function setScope(scope: MindSearchScope, checked: boolean | "indeterminate" | undefined): void {
  void props.actions.setScope(scope, checked === true);
}
</script>

<template>
  <EditorUIFloatingPanel :open="search.open" :root="root" :viewport="viewport" :title="t('findReplace')" :close-label="t('closeFindReplace')"
    class="qk-mind-search-card" @close="actions.close()">
    <EditorUISearchPanel :labels="labels" :state="search" :editable="editable" :status="feedback.status" :notice="feedback.notice"
      :committed="feedback.committed" :whole-word-available="feedback.wholeWordAvailable" :ignore-width-available="false"
      :in-selection-available="!!search.branch" :replace-disabled="state.busy || state.composing" :replace-all-disabled="state.busy || state.composing"
      :results="results" legacy-class-prefix="qk-mind-search"
      @select="actions.select" @replace-all="actions.replaceAll" @option-change="actions.recommit">
      <template #options>
        <div class="qk-mind-search__scopes" role="group" :aria-label="t('searchScope')">
          <span class="qk-mind-search__scope-title">{{ t('searchScope') }}</span>
          <QuireCheckbox v-for="scope in mindSearchScopes" :key="scope" size="sm" :label="mindSearchFieldName(scope, t)"
            :checked="search.scopes.includes(scope)" @update:checked="setScope(scope, $event)" />
        </div>
        <div v-if="feedback.elsewhere.length" class="qk-mind-search__elsewhere">
          <QuireButton v-for="hint in feedback.elsewhere" :key="hint.scope" size="xs" variant="soft" color="neutral" @click="setScope(hint.scope, true)">{{ hint.label }}</QuireButton>
        </div>
      </template>
    </EditorUISearchPanel>
  </EditorUIFloatingPanel>
</template>
