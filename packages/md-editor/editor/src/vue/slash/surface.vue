<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { QuireCommandList, QuireIcon, QuireScrollArea, type QuireKitCommandListHandle } from "@quirekit/ui/vue";
import type { MdEditorLocale } from "../types";
import type { MdSlashSession } from "./types";
import { chooseMdEntry, mdEntryLabels, mdSlashCap, mdSlashItems } from "../../workspace/blocks/entry";
import { useMdCaretPopup } from "../overlays/caret-popup";
import { blockToneStyle } from "../blocks/tones";
import type { MdBlockInsertionRequest, MdBlockInsertionTarget } from "../blocks/insertion/types";
import "./surface.css";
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
const items = computed(() => mdSlashItems(props.session,props.locale,props.mentions));
const labels = computed(() => mdEntryLabels(props.locale));
const target = computed<MdBlockInsertionTarget>(() => ({ controls: props.session.controls, side: "replace" }));
const { surface, placement, style, measure } = useMdCaretPopup({
  element: () => editor.value.element, line: () => props.session.controls.rect, revision: () => props.session.query,
  chromeBottom: () => props.chromeBottom(), scroller: ".md-slash-viewport", dismiss: () => emit("close"),
  cap: () => mdSlashCap(editor.value.element),
});
// A longer filtered list can grow inside an unchanged box, which no resize reports.
watch(items, measure, { flush: "post" });

/** @param event - Native editor keydown. @returns Whether the shared command list consumed it. */
function handleKeydown(event: KeyboardEvent): boolean { return list.value?.handleKeydown(event) ?? false; }
/** @param value - Selected installed insertion identity. */
function insert(value: string): void {
  if (!items.value.some(item => item.key === value)) return;
  const action = chooseMdEntry(target.value,props.locale,value);
  if (action === "conflict") return;
  if (action !== "close") emit("insert",action);
  emit("close");
}
defineExpose({ handleKeydown });
</script>
<template>
  <div v-if="placement" ref="surface" class="md-slash-menu qk-popover__content qk-popover__content--border-subtle" :data-side="placement.side" :style="style"
    data-md-slash-menu data-qk-not-prose @pointerdown.prevent>
    <!-- Rendered inside the document layer: absolute, in layer pixels, moved by the browser while scrolling. -->
    <QuireScrollArea scrollbar-visibility="always" viewport-class="md-slash-viewport">
      <QuireCommandList ref="list" :label="labels.menu" :items="items" :focus-owner="session.input" @select="insert">
        <template #leading="{ index }"><QuireIcon v-if="items[index]?.icon" :name="items[index]!.icon!" :style="blockToneStyle(items[index]!.key)" /></template>
      </QuireCommandList>
      <p v-if="!items.length" role="status" class="m-0 p-qk-surface text-qk-helper text-qk-text-secondary">{{ labels.empty }}</p>
    </QuireScrollArea>
  </div>
</template>
