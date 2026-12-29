<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { QuireButton, QuireCheckbox, QuireIcon, QuireIconButton, QuireInput, QuireSegmented } from "@quirekit/ui/vue";
import type { SearchPanelProps, SearchParameters } from "@quirekit/msfe-core";
import { mdLocaleKey } from "../context";
import { mdEditorMessages } from "../messages";
import { bindMdSearchMode, focusMdSearchField } from "../../search/mode";
import { mdSearchPanel } from "../../search/panel";
import type { MdSearchMode } from "../../search/types";
import "./panel.css";

// Search panel aligned with Classic's find-and-replace card. CodeMirror owns the query, matches,
// selection and transactions; this component only edits the query and runs explicit actions.
const props = defineProps<{ /** Current search state and actions from the editor. */ view: SearchPanelProps }>();
const locale = inject(mdLocaleKey, shallowRef("zh-CN"));
const text = computed(() => mdEditorMessages[locale.value]);
const root = useTemplateRef<HTMLElement>("root");
const mode = shallowRef<MdSearchMode>("find");
/** Replace-all outcome, shown until the query changes. */
const replaced = shallowRef<number | null>(null);

const controls = computed(() => mdSearchPanel(props.view, locale.value, replaced.value));

watch(() => JSON.stringify(props.view.query), () => { replaced.value = null; });
// Replace-all leaves no matches; any match reappearing (undo, new text) returns to the count.
watch(() => props.view.matches.total, total => { if (total > 0) replaced.value = null; });
watch(() => props.view.readOnly, readOnly => { if (readOnly) mode.value = "find"; });

/** @param changes - Query fields edited in the panel. */
function update(changes: Partial<SearchParameters>): void { props.view.setQuery(changes); }

/** @param next - Requested panel mode; replace falls back to find while read-only. */
async function setMode(next: unknown): Promise<void> {
  if (next !== "find" && next !== "replace") return;
  mode.value = next === "replace" && !props.view.readOnly ? "replace" : "find";
  await nextTick();
  focusMdSearchField(root.value, mode.value);
}

let unbind: (() => void) | undefined;
onMounted(() => { if (root.value) unbind = bindMdSearchMode(root.value, setMode); });
onBeforeUnmount(() => unbind?.());
</script>

<template>
  <section ref="root" class="qk-floating-panel md-search" role="search" :aria-label="text.searchTitle">
    <header class="qk-floating-panel__header md-search__header">
      <h2 class="qk-floating-panel__title">{{ text.searchTitle }}</h2>
      <QuireIconButton inline class="qk-panel-close" :label="text.searchClose" :title="text.searchClose" @click="view.run('close')">
        <QuireIcon name="close" :size="16" />
      </QuireIconButton>
    </header>
    <div class="md-search__body qk-layout-form">
      <QuireSegmented v-if="!view.readOnly" equal size="sm" :label="text.searchMode" :items="controls.items" :model-value="mode" @update:model-value="setMode" />
      <QuireInput width="100%" size="sm" clearable name="search" main-field="true" :aria-label="text.searchFind" :placeholder="text.searchFindPlaceholder"
        :model-value="view.query.search" @update:model-value="update({ search: String($event ?? '') })" />
      <QuireInput v-if="mode === 'replace'" width="100%" size="sm" name="replace" :aria-label="text.searchReplace" :placeholder="text.searchReplacePlaceholder"
        :model-value="view.query.replace" @update:model-value="update({ replace: String($event ?? '') })" />
      <div class="md-search__options" role="group" :aria-label="text.searchOptions">
        <QuireCheckbox v-for="flag in controls.flags" :key="flag.field" size="sm" :label="flag.label" :checked="view.query[flag.field]"
          @update:checked="update({ [flag.field]: $event === true })" />
      </div>
      <div class="md-search__navigation qk-layout-row">
        <p class="md-search__status qk-layout-caption" role="status" aria-live="polite">{{ controls.status }}</p>
        <QuireIconButton size="sm" :label="text.searchPrevious" :title="text.searchPrevious" :disabled="!controls.searchable" @click="view.run('previous')">
          <QuireIcon name="chevronUp" :size="16" />
        </QuireIconButton>
        <QuireIconButton size="sm" :label="text.searchNext" :title="text.searchNext" :disabled="!controls.searchable" @click="view.run('next')">
          <QuireIcon name="chevronDown" :size="16" />
        </QuireIconButton>
      </div>
      <div v-if="mode === 'replace'" class="md-search__actions">
        <QuireButton variant="soft" size="sm" :disabled="!controls.searchable" @click="view.run('replace')">{{ text.searchReplaceOne }}</QuireButton>
        <QuireButton color="primary" variant="solid" size="sm" :disabled="!controls.searchable" @click="replaced = controls.replaceAll()">{{ text.searchReplaceAll }}</QuireButton>
      </div>
    </div>
  </section>
</template>
