<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import ParagraphPanel from "../paragraph/panel.vue";
import FontDialog from "./fonts/dialog.vue";
import { useBlockFontScope } from "./fonts/state";
import type { BlockFontTarget } from "../../ui/state/types";
import BlockInsertToolbar from "../insert/toolbar.vue";
import BlockListGallery from "../lists/gallery.vue";
import { computed, markRaw } from "vue";
import type { QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import { QuireToolbar } from "@quirekit/ui/vue";
import type { BlockToolbarProps } from "../types";
import { blockToolbarItems, blockSelectionRows, blockCompactSelectionItems } from "../../ui/toolbar/catalog";
import { runBlockToolbarAction } from "../../ui/toolbar/actions";
import BlockToolbarColor from "./color.vue";
import BlockToolbarUnderline from "./underline.vue";
import BlockToolbarField from "./field.vue";
import { useBlockLinkScope } from "../links/state";

const { t, localize } = useBlockLocale();


const props = defineProps<BlockToolbarProps & { /** Shared compact two-row selection surface. */ selection?: boolean; /** Collapse the inline toolbar into a mobile action sheet. */ compact?: boolean }>();
const emit = defineEmits<{ search: []; feedback: [message: string] }>();
const renderers = { paragraph: markRaw(ParagraphPanel), field: markRaw(BlockToolbarField), color: markRaw(BlockToolbarColor), insert: markRaw(BlockInsertToolbar), underline: markRaw(BlockToolbarUnderline) };
const items = computed(() => blockToolbarItems(props.editor, props.format, props.editable, props.undo, props.redo));
const fontScope = useBlockFontScope(props.editor);
const layout = computed(() => {
  if (props.compact) return { items: localize(props.selection ? blockCompactSelectionItems(items.value) : items.value),
    mode:"mobile", overflow:"collapse", popupPresentation:"bottom" } as const;
  if (!props.selection) return { items: localize(items.value) };
  return { rows: localize(blockSelectionRows(items.value)) };
});
const links = useBlockLinkScope(props.editor);
/** Routes both fields and native controls through one command path. @param event - Public toolbar intent. */
function execute(event: QuireKitToolbarExecuteEvent): void {
  if (event.item.value === "search") { emit("search"); return; }
  if (event.item.value === "link") { links.open(); return; }
  const value = event.source === "custom" ? event.payload : event.value;
  if (value === "font-settings") { fontScope.dialog.value = true; return; }
  if (typeof value === "string" && value.startsWith("font-target:")) { fontScope.target.value = value.slice(12) as BlockFontTarget; return; }
  if (typeof value !== "string") return;
  const message = runBlockToolbarAction(props.editor, value);
  if (message) emit("feedback", message);
}

</script>

<template>
  <QuireToolbar :label="t(selection ? t('文字快捷操作') : t('文档格式'))" :variant="selection ? 'elevated' : 'outlined'" v-bind="layout" :renderers="renderers" :context="props"
    :sizing="selection && !compact ? 'units' : 'natural'" :align="selection ? 'start' : 'center'" preserve-focus :class="!selection && 'qk-block-editor__format-toolbar'" @execute="execute">
    <template #content="scope">
      <BlockListGallery v-if="scope.item.value === 'bulletList' || scope.item.value === 'orderedList'" :editor="editor"
        :kind="scope.item.value === 'bulletList' ? 'bullet' : 'ordered'" @close="scope.setExpanded(false)" />
    </template>
  </QuireToolbar>
  <FontDialog v-if="!selection" :editor="editor" :format="format" :editable="editable" :undo="undo" :redo="redo" />
</template>
