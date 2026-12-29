<script setup lang="ts">
import { useMindEditorMessages } from "../messages";
import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuirePagination, QuireButton, QuireContextMenu, QuireIcon, QuireIconButton, QuireInput, QuireTreeView } from "@quirekit/ui/vue";
import type { MindEditorNavigationProps } from "./types";
import { mindEditorOutlineNodes } from "../../ui/outline";
import { createMindOutline, initialMindOutline, mindOutlinePage } from "../../ui/navigation/outline";

const { t } = useMindEditorMessages();
const props = defineProps<MindEditorNavigationProps>();
const emit = defineEmits<{
  /** Collapses the outline. */ close: [];
  /** Reports active-instance failures. */ error: [reason: unknown];
  /** A context menu choice the editor runs, as from the canvas menu. */ command: [value: string];
}>();
const tree = ref<HTMLElement>();
const view = shallowRef(initialMindOutline());
const outline = createMindOutline({
  get editor() { return props.editor; },
  get tree() { return tree.value; },
  report: reason => emit("error",reason),
  command: value => emit("command",value)
}, next => { view.value = next; });
const draft = computed({get:() => view.value.draft, set:outline.draft});
const entries = computed(() => view.value.entries);
const nodes = computed(() => mindEditorOutlineNodes(entries.value,t));
const selected = computed(() => props.state.selectedCount === 1 && props.state.selectedId ? [props.state.selectedId] : []);
const matches = computed(() => view.value.matches);
const page = computed(() => mindOutlinePage(view.value));
const unavailable = computed(() => props.state.busy || props.state.composing);
watch([() => props.editor, () => props.version, unavailable], () => outline.refresh(props.version), {immediate:true});
onBeforeUnmount(outline.dispose);
</script>

<template>
  <aside class="qk-mind-editor__outline" :aria-label="t('find')" @keydown="outline.panelKey">
    <header class="qk-mind-editor__outline-header"><strong>{{ t('find') }}</strong><QuireIconButton inline class="qk-panel-close" :label="t('closeFind')" @click="emit('close')"><QuireIcon name="panelLeftClose" /></QuireIconButton></header>
    <QuireInput :model-value="view.query" @update:model-value="outline.search" :aria-label="t('searchTopics')" :placeholder="t('searchPlaceholder')" width="100%" clearable @keydown="outline.searchKey" />
    <template v-if="view.query.trim()">
      <div class="qk-mind-editor__outline-controls">
        <span aria-live="polite">{{ matches.length ? page.position : t('noMatches') }}</span>
        <QuireIconButton :label="t('previousMatch')" variant="ghost" size="sm" :disabled="!matches.length || unavailable" @click="outline.step(-1)"><QuireIcon name="chevronUp" /></QuireIconButton>
        <QuireIconButton :label="t('nextMatch')" variant="ghost" size="sm" :disabled="!matches.length || unavailable" @click="outline.step(1)"><QuireIcon name="chevronDown" /></QuireIconButton>
      </div>
      <div class="qk-mind-editor__outline-scroll">
        <ul class="qk-mind-editor__results">
          <li v-for="entry in page.results" :key="entry.id">
            <QuireButton variant="ghost" color="neutral" :disabled="unavailable || state.readOnly && entry.hidden" :aria-current="state.selectedId === entry.id ? 'true' : undefined"
              :title="entry.text" @click="outline.reveal(entry.id)">{{ entry.text || t('emptyTopic') }}<small v-if="entry.hidden">{{ t('collapsedContent') }}</small></QuireButton>
          </li>
        </ul>
      </div>
      <div v-if="matches.length > page.pageSize" class="qk-mind-editor__outline-controls">
        <QuirePagination size="sm" :count="matches.length" :page-size="page.pageSize" :page="view.page + 1" @page-change="outline.page($event.page)"
          :layout="['previous', 'compact', 'next']"
          :previous-label="t('previousPage')" :next-label="t('nextPage')" />
      </div>
    </template>
    <template v-else>
      <p class="qk-mind-editor__outline-note">{{ t('topicCount', { count: entries.length }) }}</p>
      <QuireContextMenu :label="t('contextLabel')" :items="contextItems" width="300px" @select="outline.context">
        <template #trigger>
          <div ref="tree" class="qk-mind-editor__outline-scroll" @keydown.capture="outline.treeKey" @contextmenu.capture="outline.prepare">
            <QuireTreeView :label="t('outline')" :nodes="nodes" :selected-value="selected" :expanded-value="view.expanded" @update:expanded-value="outline.expand" :expand-on-click="false" lazy-mount unmount-on-exit
              @node-activate="outline.reveal($event.id)">
              <template v-for="slot in ['branch', 'item'] as const" :key="slot" #[slot]="{ node }">
                <input v-if="view.renaming === node.id" :ref="outline.renameField" v-model="draft" data-qk-outline-rename class="qk-mind-editor__outline-rename" :aria-label="t('editText')"
                  maxlength="10000" @keydown="outline.renameKey" @blur="outline.commit" @click.stop @pointerdown.stop @dblclick.stop />
                <span v-else class="qk-tree-view__label" @dblclick.stop="outline.rename(node.id)">{{ node.label }}</span>
              </template>
            </QuireTreeView>
          </div>
        </template>
      </QuireContextMenu>
    </template>
    <p v-if="view.hidden" class="qk-mind-editor__outline-note" role="status">{{ t('collapsedReadOnly') }}</p>
  </aside>
</template>
