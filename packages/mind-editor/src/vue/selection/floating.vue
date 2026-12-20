<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import type { QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import { QuireToolbar } from "@quirekit/ui/vue";
import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindEditorAnnotationSelectionToolbar, mindEditorSelectionToolbar } from "../../ui/selection";
import type { MindMapAppearance } from "@quirekit/mind-map-simple";
import QuickStyle from "../formatting/quick.vue";
import { useMindEditorMessages } from "../messages";
import "./floating.css";

const props = defineProps<{
  /** Current editor lifetime. */ editor: MindMapEditor;
  /** Selection, view and editing state; any change re-places the toolbar. */ state: MindMapEditorState;
  /** Whether commands are accepted now. */ ready: boolean;
  /** Visible workspace panel, for the pressed style toggle. */ panel: string | null;
  /** Canvas element whose presses hide the toolbar until release. */ canvas: HTMLElement | undefined;
  /** Accepted document invalidation counter, for the style picker's pressed states. */ version: number;
  /** Current theme colors the quick styles derive from. */ appearance: MindMapAppearance;
}>();
const emit = defineEmits<{ /** One selection command. */ execute: [event: QuireKitToolbarExecuteEvent]; /** Command failure. */ error: [reason: unknown] }>();
const renderers = { quickStyle: QuickStyle };
const context = computed(() => ({ editor: props.editor, state: props.state, version: props.version, appearance: props.appearance, report: (reason: unknown) => emit("error", reason) }));
const { t } = useMindEditorMessages();
/** Space between the selection and the toolbar, clear of the quick-add handles. */
const GAP = 12;
/** Minimum distance from the canvas edges. */
const MARGIN = 8;
const viewport = shallowRef({ width: 0, height: 0 });
watch(() => props.canvas, (canvas, _, cleanup) => {
  const Observer = canvas?.ownerDocument.defaultView?.ResizeObserver;
  if (!canvas || !Observer) return;
  const observer = new Observer(([entry]) => { if (entry) viewport.value = entry.contentRect; });
  observer.observe(canvas);
  cleanup(() => observer.disconnect());
}, { immediate: true });
const root = ref<HTMLElement>(), pressing = ref(false), size = shallowRef({ width: 0, height: 0 });
const items = computed(() => props.state.selectedAnnotation ? mindEditorAnnotationSelectionToolbar(props.state, props.ready, t)
  : mindEditorSelectionToolbar(props.state, props.ready, t, props.panel));
const visible = computed(() => props.ready && !pressing.value && !props.state.editingText && !props.state.composing && (props.state.selectedCount > 0 || !!props.state.selectedAnnotation));
const overlay = computed(() => props.editor.getOverlay());
// Placed in the canvas overlay, which pans with the drawing; only zoom, selection, relayout and
// edge clamping recompute the offset. Coordinates are overlay pixels: world × scale.
// A command relayouts and re-selects its topics; meanwhile the toolbar and its open picker stay put.
let last: { left: string; top: string; maxWidth: string } | null = null;
const position = computed(() => {
  const { scale, x, y } = props.state;
  if (props.state.busy && last) return last;
  void [props.state.selectionVersion, props.state.geometryVersion, props.state.selectedCount, props.state.selectedAnnotation?.id];
  const bounds = visible.value ? props.editor.getSelectionBounds() : null, frame = viewport.value.width ? viewport.value : props.canvas?.getBoundingClientRect();
  if (!bounds || !frame) return (last = null);
  const { width, height } = size.value;
  const box = { left: bounds.x * scale, top: bounds.y * scale, right: (bounds.x + bounds.width) * scale, bottom: (bounds.y + bounds.height) * scale };
  if (x + box.right < 0 || x + box.left > frame.width || y + box.bottom < 0 || y + box.top > frame.height) return (last = null);
  const centered = (box.left + box.right) / 2 - width / 2;
  const left = Math.min(Math.max(centered, MARGIN - x), Math.max(MARGIN - x, frame.width - width - MARGIN - x));
  // Below the selection when there is no room above; the bottom handle sits there, so leave it a gap.
  const preferred = y + box.top - GAP - height >= MARGIN ? box.top - GAP - height : box.bottom + GAP * 3;
  const top = Math.max(MARGIN - y, Math.min(preferred, frame.height - height - MARGIN - y));
  return (last = { maxWidth: `${Math.max(0, frame.width - 2 * MARGIN)}px`, left: `${left}px`, top: `${top}px` });
});
watch([position, items], () => void nextTick(() => {
  const element = root.value;
  if (element && (element.offsetWidth !== size.value.width || element.offsetHeight !== size.value.height)) size.value = { width: element.offsetWidth, height: element.offsetHeight };
}), { immediate: true });
/** @param event - Press on the canvas; the toolbar steps aside while a drag moves topics or the view. */
function press(event: PointerEvent): void {
  if (!root.value?.contains(event.target as Node)) pressing.value = true;
}
/** Shows the toolbar again once the press ends. */
function release(): void { pressing.value = false; }
watch(() => props.canvas, (canvas, previous) => {
  previous?.removeEventListener("pointerdown", press, true);
  canvas?.addEventListener("pointerdown", press, true);
}, { immediate: true });
onMounted(() => { window.addEventListener("pointerup", release); window.addEventListener("pointercancel", release); });
onBeforeUnmount(() => {
  props.canvas?.removeEventListener("pointerdown", press, true);
  window.removeEventListener("pointerup", release); window.removeEventListener("pointercancel", release);
});
</script>

<template>
  <Teleport v-if="overlay && position" :to="overlay">
  <div ref="root" class="qk-mind-editor__selection-toolbar" :style="position" @mousedown.stop @pointerdown.stop @click.stop @dblclick.stop>
    <QuireToolbar :label="t('selectionToolbar')" :items="items" :renderers="renderers" :context="context" variant="elevated" align="start" preserve-focus overflow="collapse" @execute="emit('execute', $event)" />
  </div>
  </Teleport>
</template>
