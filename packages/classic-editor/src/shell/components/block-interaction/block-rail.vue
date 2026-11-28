<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import { QuireMenu } from "@quirekit/ui/vue";
import { EditorUIBlockActions, EditorUIBlockDragPreview, EditorUIBlockRail } from "@quirekit/editor-ui/vue/block-rail";
import { placeEditorUIBlockRail } from "@quirekit/editor-ui/block-rail";
import { ClassicEditorAnchoredOverlay, projectClassicEditorAnchoredOverlayAnchor, resolveClassicEditorDocumentOverlayHost } from "@classic/ui/anchored-overlay";
import type { ClassicEditorShellModel } from "../../types";
import { useBlockRail } from "./use-block-rail";
import { useBlockTypes } from "./use-block-types";
import { railHeight, railInset, railInsertWidth, railWidth, useBlockPresentation } from "./presentation";
import BlockFormatting from "./menu/formatting.vue";
import InsertPanel from "./insert/panel.vue";
import InsertSubmenu from "./menu/insert-submenu.vue";
import BlockComment from "./menu/comment.vue";
import type { ClassicEditorSelectionPopupTrigger } from "@classic/types";

/** Product-owned rail inputs. */
interface Props {
  /** Current shell context. */
  readonly model: ClassicEditorShellModel;
  /** Product root and clipping owner. */
  readonly root: HTMLElement | undefined;
}
const props = defineProps<Props>();
const { hover, menu, preview, editor, press, open, openInsert, move, insertionTarget } = useBlockRail(toRef(props, "model"), toRef(props, "root"));
const { types, typeItems, convert } = useBlockTypes(toRef(props, "model"), menu);
const english = computed(() => props.model.locale.startsWith("en"));
const presentation = useBlockPresentation(toRef(props, "model"), computed(() => hover.value?.block.node));
const anchor = computed(() => {
  if (!hover.value) return null;
  const rect = hover.value.fragment.rect;
  const corridor = railWidth + (presentation.value?.empty ? railInsertWidth : 0);
  // Anchor to the launcher corridor so the menu never covers its own handle.
  return { x: rect.x - corridor, y: rect.y, rects: [{ x: rect.x - corridor, y: rect.y, width: corridor, height: rect.height }] };
});
/** @returns The block's first line box, or null when the block is not text or that line is not in the hovered fragment. */
function firstLine(): { y: number; height: number } | null {
  const current = hover.value, view = editor()?.view;
  if (!current || !view || !current.block.node.isTextblock) return null;
  const line = view.coordsAtPos(current.block.from + 1), { y, height } = current.fragment.rect;
  return line.top >= y && line.bottom <= y + height ? { y: line.top, height: line.bottom - line.top } : null;
}
const railPlacement = computed(() => {
  const host = props.root && resolveClassicEditorDocumentOverlayHost(props.root)?.parentElement;
  if (!host || !hover.value) return null;
  // Keep the rail in the unzoomed scroll content, below active selection chrome.
  // The optional insert button grows to the left away from the text.
  const rect = hover.value.fragment.rect, rail = placeEditorUIBlockRail({ block: rect, firstLine: firstLine(), contentLeft: rect.x,
    kind: hover.value.block.node.isTextblock ? "text" : "object", railHeight, inset: railInset });
  const point = projectClassicEditorAnchoredOverlayAnchor({ x: rail.right, y: rail.top }, host);
  return { host, style: { left: `${point.x}px`, top: `${point.y}px` } };
});
const clipboardError = ref(false);
const trigger = computed<ClassicEditorSelectionPopupTrigger | null>(() => {
  const selection = props.model.context?.editor.state.pm.selection;
  const rect = hover.value?.fragment.rect;
  if (!rect || !selection || menu.value !== "block" || selection.toJSON().type !== "quire-block-range") return null;
  return { kind: "selection-popup", from: selection.from, to: selection.to,
    rect: { left: rect.x, right: rect.x + rect.width, top: rect.y, bottom: rect.y + rect.height, width: rect.width, height: rect.height } };
});

/** @param zh - Chinese label. @param en - English label. @returns Active localized label. */
const text = (zh: string, en: string): string => english.value ? en : zh;
/** @param action - Captured command closure. */
const execute = (action: () => unknown): void => { action(); menu.value = null; editor()?.view.focus(); };
/** @param cut - Routes copy or cut through the mounted rich clipboard controller. */
function copy(cut = false): void {
  const e = editor();
  const ownerDocument = props.root?.ownerDocument;
  if (!e || !ownerDocument) return;
  clipboardError.value = false;
  // Match the table toolbar's native route: the controller owns every MIME,
  // resource hook and protected cut, including selections containing no text.
  e.view.focus();
  try {
    clipboardError.value = !ownerDocument.execCommand(cut ? "cut" : "copy");
    if (!clipboardError.value) menu.value = null;
  } catch { clipboardError.value = true; }
}
watch(menu, () => { clipboardError.value = false; });
</script>

<template>
  <Teleport v-if="railPlacement" :to="railPlacement.host">
    <EditorUIBlockRail v-if="hover && !preview && presentation" :presentation="presentation" :placement="railPlacement.style" :menu="menu" :english="english"
      @insert="openInsert('before')" @press="press" @open="open" />
  </Teleport>
  <Teleport v-if="root" :to="root">
    <EditorUIBlockDragPreview v-if="preview" :preview="preview" :fallback="text('所选块', 'Selected block')" />
  </Teleport>
  <ClassicEditorAnchoredOverlay v-if="root" :editor-root="root" :show="menu !== null" :anchor="anchor" placement="left-start" overlay-family="block-menu" @update:show="!$event && (menu = null)">
    <template #default="{ ownerAttributes, style, portalTarget }">
      <QuireMenu v-bind="ownerAttributes" :style="[style, { '--qk-toolbar-surface': 'transparent' }]" :open="menu !== null" :initial-focus="menu === 'block' ? 'menu' : 'auto'" :width="menu === 'insert' ? '240px' : '200px'" :positioned="false" :portalled="false" :close-on-select="false" :aria-label="menu === 'insert' ? text('插入内容', 'Insert content') : text('块操作', 'Block actions')" :lang="model.locale" data-block-menu @update:open="!$event && (menu = null)">
        <InsertPanel v-if="menu === 'insert' && insertionTarget()" :model="model" :target="insertionTarget()!" :types="types"
          :parent-id="ownerAttributes['data-qk-classic-overlay']" :portal-target="portalTarget" @close="menu = null" />
        <template v-else>
          <BlockFormatting v-if="trigger" :model="model" :trigger="trigger" :types="typeItems" :parent-id="ownerAttributes['data-qk-classic-overlay']" :portal-target="portalTarget" @convert="convert" @close="menu = null" />
          <InsertSubmenu v-for="side in (['before', 'after'] as const)" :key="side" :model="model" :side="side"
            :parent-id="ownerAttributes['data-qk-classic-overlay']" :items="types" :resolve-target="insertionTarget" :portal-target="portalTarget" @close="menu = null" />
          <EditorUIBlockActions :can-move-up="move(-1, true)" :can-move-down="move(1, true)" :can-cut="!!editor()?.can().deleteSelection()"
            :can-delete="!!editor()?.can().deleteSelection()" :english="english" @move="move" @copy="copy" @delete="execute(() => editor()?.commands.deleteSelection())" />
          <BlockComment v-if="trigger" :model="model" :trigger="trigger" @close="menu = null" />
          <p v-if="clipboardError" role="status">{{ text('复制未完成，请使用系统复制快捷键重试。', 'Copy failed. Try the system copy shortcut.') }}</p>
        </template>
      </QuireMenu>
    </template>
  </ClassicEditorAnchoredOverlay>
</template>
