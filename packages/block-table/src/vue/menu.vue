<script setup lang="ts">
import { useBlockLocale } from "@quirekit/block-editor/vue";
import { computed, markRaw, onMounted, shallowRef, watch } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { bindEditorToolbar, type EditorToolbarPlugin } from "@quirekit/editor-ui/workspace";
import { QuireToolbar, useQuireNarrowLayout } from "@quirekit/ui/vue";
import { blockTableViewport } from "../chrome/context";
import { bindBlockTableMenu, blockTableMenuAnchor } from "../ui/menu";
import { tableToolbarItems } from "../ui/catalog";
import type { BlockTableMenuState } from "../ui/types";
import TableChrome from "./chrome.vue";
import TableFill from "./fill.vue";
import TableStyles from "./styles/panel.vue";

const { t, localize, locale } = useBlockLocale();
const props = defineProps<{
  editor: Editor;
  editable: boolean;
  viewport?: HTMLElement;
  toolbarPlugins?: readonly EditorToolbarPlugin<Editor>[];
}>();
const mounted = shallowRef(false);
onMounted(() => { mounted.value = true; });
const host = computed(() => mounted.value && props.editable ? props.viewport ?? blockTableViewport(props.editor) : null);
const narrow = useQuireNarrowLayout(host,560);
const menu = shallowRef<BlockTableMenuState>();
watch([host,() => props.editor], ([viewport,editor],_,cleanup) => {
  menu.value = undefined;
  if (viewport) cleanup(bindBlockTableMenu(editor,viewport,next => { menu.value = next; }));
});
const tools = computed(() => {
  const target = menu.value?.target;
  const entries = target && menu.value?.selectionOwned ? localize(tableToolbarItems(props.editor,target)) : [];
  return bindEditorToolbar(entries,props.toolbarPlugins,"table",false);
});
const anchor = computed(() => menu.value ? blockTableMenuAnchor(menu.value,narrow.value) : null);
const renderers = { fill:markRaw(TableFill), styles:markRaw(TableStyles) };
</script>
<template>
  <template v-if="host && menu?.target && menu.model && menu.scrollModel">
    <TableChrome :editor="editor" :target="menu.target" :model="menu.model" :scroll-model="menu.scrollModel" :viewport="host"
      :identity="menu.identity" :selection-owned="menu.selectionOwned" />
    <EditorUIAnchoredOverlay :show="menu.selectionOwned" :anchor="anchor" :placement="narrow ? 'top-start' : menu.placement" layer="chrome">
      <div data-block-table-tools>
        <QuireToolbar :key="menu.generation" :label="t('表格操作')" :items="tools.items" :renderers="renderers"
          :context="{editor,locale,target:menu.target,heading:menu.heading}" variant="elevated" preserve-focus overflow="collapse"
          :mode="narrow ? 'mobile' : 'desktop'" :popup-presentation="narrow ? 'bottom' : 'anchored'"
          @execute="tools.execute(editor,$event.value,menu.execute)" />
        <span v-if="menu.message" class="qk-type-helper" role="status">{{ t(menu.message) }}</span>
      </div>
    </EditorUIAnchoredOverlay>
  </template>
</template>
