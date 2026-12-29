<script setup lang="ts">
import { useBlockLocale } from "@quirekit/block-editor/vue";
import { computed } from "vue";
import { QuireMenu } from "@quirekit/ui/vue";
import { blockTableCornerItems } from "../ui/catalog";
import { executeBlockTableTool } from "../ui/tools";
import type { Editor, QuireMountedTableChromeModel } from "@quirekit/core";
import { useEditorUIOverlayHost, EditorUITableChrome } from "@quirekit/editor-ui/vue";
import { insertTableBoundary, moveTableAxis, resizeTableAxis } from "../chrome/commands";
import { blockTableRails } from "../chrome/rails";
import { selectTableBar, tableMoveSource } from "../chrome/selection";
import type { BlockTableTarget } from "../ui/types";

const { t, localize, locale: productLocale } = useBlockLocale();
const locale = computed(() => productLocale.value);
const props = defineProps<{
 /** Canonical command and history owner. */
 editor: Editor;
 /** Exact source document and table retained for each action. */
 target: BlockTableTarget;
 /** Client geometry and unscaled source sizes for hit testing. */
 model: QuireMountedTableChromeModel;
 /** Same geometry projected into the scrolling viewport. */
 scrollModel: QuireMountedTableChromeModel;
 /** Scroll container that owns the teleported controls. */
 viewport: HTMLElement;
 /** Invalidates in-flight gestures when document or viewport changes. */
 identity: number;
 /** Whether canonical selection owns the rail presentation. */
 selectionOwned: boolean;
}>();
const overlays = useEditorUIOverlayHost();
const fragment = computed(() => props.scrollModel.fragments[0]!);
const menu = computed(() => blockTableCornerItems(props.editor, props.target));
/** @param value - Exact-target action chosen from the corner menu. */
function execute(value: string | number): void {
 executeBlockTableTool(props.editor, props.target, String(value), props.model);
 props.editor.commands.focus();
}
const rails = computed(() => blockTableRails(props.editor,props.target,fragment.value,props.selectionOwned));
</script>
<template>
 <EditorUITableChrome :fragment="fragment" :sizing="model.sizing" :hit-fragment="model.fragments[0]!" :teleport-target="overlays?.host.value ?? viewport"
  :interaction-root="viewport" :owner-document="viewport.ownerDocument" :theme-root="viewport" :identity="identity" :locale="locale" :selection-owned="selectionOwned"
  :row-index="target.rect.startRow" :column-index="target.rect.startColumn" :row-background="rails.background('row')" :column-background="rails.background('column')"
  :selected="rails.selected" :current="rails.current" :move-source="axis => tableMoveSource(editor, target, axis)"
  @select="(mode, index, extend) => selectTableBar(editor, target, mode, index, extend)"
  @insert="insertTableBoundary(editor, target, $event)" @resize="resizeTableAxis(editor, target, model, $event)" @move="moveTableAxis(editor, target, $event)">
  <template #corner="{ selected: covered, activate }">
   <QuireMenu :portal-target="overlays?.host.value ?? viewport" :aria-label="t('选择整表')" :items="localize(menu)" @select="execute">
    <template #trigger><button type="button" class="qk-editor-table__corner" data-table-bar="table" :aria-label="t('选择整表')" :aria-pressed="covered" @pointerdown.prevent.stop @click.capture="activate" /></template>
   </QuireMenu>
  </template>
 </EditorUITableChrome>
</template>
