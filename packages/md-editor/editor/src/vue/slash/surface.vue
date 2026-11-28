<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { QuireCommandList, QuireIcon, QuireScrollArea, type QuireKitCommandListHandle } from "@quirekit/ui/vue";
import type { MdEditorLocale } from "../types";
import type { MdSlashSession } from "./types";
import { useMdCaretPopup } from "../overlays/caret-popup";
import { blockInsertionItems, blockInsertionSource } from "../blocks/insertion/catalog";
import { blockInsertionCommand } from "../blocks/insertion/command";
import { blockToneStyle } from "../blocks/tones";
import { searchBlockInsertions } from "../blocks/insertion/search";
import type { MdBlockInsertionRequest, MdBlockInsertionTarget } from "../blocks/insertion/types";
const props = defineProps<{
  /** Measured native query and versioned replacement intent. */ session: MdSlashSession;
  /** Product language. */ locale: MdEditorLocale;
  /** Whether host contacts are installed. */ mentions: boolean;
  /** @returns Client y of the toolbar's bottom edge right now, in flow or stuck; the menu never opens underneath it. */ chromeBottom: () => number;
}>();
const emit = defineEmits<{
  /** Dismiss without changing the typed slash query. */ close: [];
  /** Reuse the shared parameter editor before replacing source. */ insert: [request: MdBlockInsertionRequest];
}>();
const list = shallowRef<QuireKitCommandListHandle>();
const editor = computed(() => props.session.controls.editor);
const catalog = computed(() => blockInsertionItems(editor.value, props.locale, props.mentions));
const items = computed(() => searchBlockInsertions(catalog.value, props.session.query));
const label = computed(() => props.locale === "en" ? "Insert content" : "插入内容");
const target = computed<MdBlockInsertionTarget>(() => ({ controls: props.session.controls, side: "replace" }));
/** Tallest list before it scrolls, further limited to 55% of the window and to the space beside the caret line. */
const listCap = 360;
const { surface, placement, style, measure } = useMdCaretPopup({
  element: () => editor.value.element, line: () => props.session.controls.rect, revision: () => props.session.query,
  chromeBottom: () => props.chromeBottom(), scroller: ".md-slash-viewport", dismiss: () => emit("close"),
  cap: () => Math.min(listCap, (editor.value.element.ownerDocument.defaultView?.innerHeight ?? listCap / 0.55) * 0.55),
});
// A longer filtered list can grow inside an unchanged box, which no resize reports.
watch(items, measure, { flush: "post" });

/** @param event - Native editor keydown. @returns Whether the shared command list consumed it. */
function handleKeydown(event: KeyboardEvent): boolean { return list.value?.handleKeydown(event) ?? false; }
/** @param value - Selected installed insertion identity. */
function insert(value: string): void {
  if (!items.value.some(item => item.key === value)) return;
  const source = blockInsertionSource(editor.value, props.locale, value);
  const request = { ...target.value, value };
  if (source !== null) {
    if (editor.value.run(blockInsertionCommand(target.value, source), props.session.controls.target).ok) emit("close");
  } else {
    // Source stays intact until the shared parameter writer confirms its draft.
    emit("insert", request); emit("close");
  }
}
defineExpose({ handleKeydown });
</script>
<template>
  <div v-if="placement" ref="surface" class="md-slash-menu qk-popover__content qk-popover__content--border-subtle" :data-side="placement.side" :style="style"
    data-md-slash-menu data-qk-not-prose @pointerdown.prevent>
    <!-- Rendered inside the document layer: absolute, in layer pixels, moved by the browser while scrolling. -->
    <QuireScrollArea scrollbar-visibility="always" viewport-class="md-slash-viewport">
      <QuireCommandList ref="list" :label="label" :items="items" :focus-owner="session.input" @select="insert">
        <template #leading="{ index }"><QuireIcon v-if="items[index]?.icon" :name="items[index]!.icon!" :style="blockToneStyle(items[index]!.key)" /></template>
      </QuireCommandList>
      <p v-if="!items.length" role="status" class="m-0 p-qk-surface text-qk-helper text-qk-text-secondary">{{ locale === 'en' ? 'No matching blocks' : '没有匹配的内容' }}</p>
    </QuireScrollArea>
  </div>
</template>
<style scoped>
/* Above the other surfaces of the layer; the layer itself ignores the pointer. Pressing the menu keeps focus in the editor. */
.md-slash-menu { position: absolute; z-index: 7; width: 256px; max-width: calc(100% - 16px); padding: 0; gap: 0; pointer-events: auto; }
:deep(.md-slash-viewport) { height: auto; max-height: var(--md-caret-popup-height, min(360px, 55dvh)); }
</style>
