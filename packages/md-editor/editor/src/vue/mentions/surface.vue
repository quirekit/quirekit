<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from "vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdMentionSource } from "../../commands/types";
import type { MdEditorLocale } from "../types";
import type { MdMentionSession } from "./types";
import { mdEditorMessages } from "../messages";
import MentionPicker from "./picker.vue";
import { useMdCaretPopup } from "../overlays/caret-popup";
const props = defineProps<{
  /** Mounted source owner. */ editor: MsfeEditor;
  /** Original source anchor and measured opening location. */ session: MdMentionSession;
  /** Host-provided contacts. */ source: MdMentionSource;
  /** Control locale. */ locale: MdEditorLocale;
  /** `document` links a host document instead of mentioning a contact. */ kind?: "mention" | "document" | undefined;
  /** @returns Client y of the toolbar's bottom edge right now, in flow or stuck; the picker never opens underneath it. */ chromeBottom: () => number;
}>();
const emit = defineEmits<{ /** Surface closed, preserving any uncommitted @ source. */ close: [] }>();
const label = computed(() => props.kind === "document" ? mdEditorMessages[props.locale].documentLink : mdEditorMessages[props.locale].mention);
const { surface, placement, ready, style } = useMdCaretPopup({
  element: () => props.editor.element, revision: () => props.session,
  line: () => ({ left: props.session.point.x, top: props.session.point.y - props.session.point.height, height: props.session.point.height }),
  chromeBottom: () => props.chromeBottom(), scroller: ".md-mention-menu__body", dismiss: close,
  cap: () => (props.editor.element.ownerDocument.defaultView?.innerHeight ?? 0) * 0.6,
});
// The search field owns the keyboard once the picker shows at its final place.
watch(ready, shown => { if (shown) surface.value?.querySelector("input")?.focus({ preventScroll: true }); }, { flush: "post" });
onBeforeUnmount(() => props.session.anchor.release());
/** Closes the picker and returns to native Markdown input. */
function close(): void { emit("close"); requestAnimationFrame(() => props.editor.focus()); }
/** @param event - Key pressed inside the picker; Escape closes unless an input method is composing. */
function keydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.isComposing || event.keyCode === 229) return;
  event.preventDefault(); event.stopPropagation(); close();
}
/** @param event - Focus leaving a picker control; moving to another element of the page closes the picker. */
function focusout(event: FocusEvent): void {
  if (event.relatedTarget instanceof Node && !surface.value?.contains(event.relatedTarget)) close();
}
</script>
<template>
  <div v-if="placement" ref="surface" class="md-mention-menu qk-popover__content qk-popover__content--border-subtle" role="dialog" :aria-label="label"
    :data-side="placement.side" :style="style" data-md-mention-menu data-qk-not-prose @keydown.capture="keydown" @focusout="focusout">
    <!-- Rendered inside the document layer: absolute, in layer pixels, moved by the browser while scrolling. -->
    <div class="md-mention-menu__body"><MentionPicker :editor="editor" :anchor="session.anchor" :source="source" :locale="locale" :kind="kind" @inserted="close" /></div>
  </div>
</template>
<style scoped>
/* Above the other surfaces of the layer; the layer itself ignores the pointer. */
.md-mention-menu { position: absolute; z-index: 7; max-width: calc(100% - 16px); padding: 0; gap: 0; overflow: visible; pointer-events: auto; }
.md-mention-menu__body { box-sizing: border-box; max-height: var(--md-caret-popup-height, 60dvh); padding: var(--qk-space-inline-tight); overflow: auto; overscroll-behavior: contain; border-radius: inherit; }
</style>
