<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, shallowRef, watch } from "vue";
import { provideQuireOverlayHost, QuireCard, QuireToolbar } from "@quirekit/ui/vue";
import { editorUIContextCardPortal } from "./context";
import { placeEditorUIContextCard } from "./position";
import { useEditorUIOverlayHost } from "../overlay/context";
import type { EditorUIOverlayRect } from "../overlay/types";
import type { EditorUIContextCardPlacement, EditorUIContextCardProps } from "./types";
import "./context-card.css";

const props = defineProps<EditorUIContextCardProps>();
const emit = defineEmits<{
  /** Reports that the card dismissed itself, by Esc or a press outside it and its editor. */
  "update:show": [show: boolean];
}>();
const slots = defineSlots<{
  /** Target summary shown before the actions, such as a link's address. */ leading?: () => unknown;
  /** Toolbar actions. */ default?: () => unknown;
  /** Feedback or detail under the header. */ body?: () => unknown;
}>();
const surface = ref<HTMLElement>();
const placement = shallowRef<EditorUIContextCardPlacement>();
const visible = computed(() => props.show && placement.value !== undefined);
const overlay = useEditorUIOverlayHost();
const layer = computed(() => overlay?.host.value);
provide(editorUIContextCardPortal, () => layer.value ?? props.root);
if (overlay) provideQuireOverlayHost({ target: () => layer.value, strategy: "absolute" });
const retained = shallowRef<readonly EditorUIOverlayRect[] | null>(null);
let frame: number | undefined;

/** @returns The visible area as viewport rectangle. */
function boundary() {
  const element = props.boundary?.() ?? overlay?.viewport.value, view = props.root.ownerDocument.defaultView!;
  const area = element?.getBoundingClientRect() ?? { left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight };
  const left = Math.max(area.left, 0), top = Math.max(area.top, 0);
  return { x: left, y: top, width: Math.min(area.right, view.innerWidth) - left, height: Math.min(area.bottom, view.innerHeight) - top };
}

/** Projects retained target fragments and places the card within the visible workspace. */
function place(): void {
  const origin = layer.value?.getBoundingClientRect();
  const rects = retained.value?.map(rect => ({ ...rect, x: rect.x + (origin?.left ?? 0), y: rect.y + (origin?.top ?? 0) }));
  const size = surface.value?.getBoundingClientRect() ?? { width: 320, height: 40 };
  const placed = props.show && rects ? placeEditorUIContextCard({ rects, boundary: boundary(), surface: size }) : undefined;
  placement.value = placed && origin ? { left: placed.left - origin.left, top: placed.top - origin.top } : placed;
}

/** Captures semantic geometry when its owner changes, keeping document-local fragments stable during scrolling. */
function refresh(): void {
  const rects = props.show ? props.resolveAnchor() : null, origin = layer.value?.getBoundingClientRect();
  retained.value = rects?.map(rect => ({ ...rect, x: rect.x - (origin?.left ?? 0), y: rect.y - (origin?.top ?? 0) })) ?? null;
  place();
}

/** @param event - Scroll notification identifying the physical ancestor of the overlay. */
function scroll(event: Event): void {
  const host = layer.value, view = props.root.ownerDocument.defaultView!;
  if (!host) { refresh(); return; }
  if (event.target !== props.root.ownerDocument && !(event.target instanceof view.Element && event.target.contains(host))) return;
  if (frame !== undefined) return;
  frame = view.requestAnimationFrame(() => { frame = undefined; place(); });
}

/** @param event - Key press anywhere in the document. Esc closes the card before the editor sees it. */
function keydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !visible.value) return;
  event.preventDefault(); event.stopImmediatePropagation();
  emit("update:show", false);
}

/** @param event - Pointer press anywhere in the document. Presses outside the card and its editor close it. */
function pointerdown(event: PointerEvent): void {
  const target = event.target as Node | null;
  if (!visible.value || !target || surface.value?.contains(target) || props.keepOpenWithin?.()?.contains(target)) return;
  emit("update:show", false);
}

const listening = { scroll, resize: refresh };
let attached: Document | undefined;
/** @param on - Whether the card is showing and follows the page. */
function listen(on: boolean): void {
  const document = on ? props.root.ownerDocument : attached, view = document?.defaultView;
  if (!document || !view) return;
  if (on === (attached === document)) return;
  const method = on ? "addEventListener" : "removeEventListener";
  // Scrolling any ancestor moves the target; capture sees scrolls of nested containers too.
  document[method]("scroll", listening.scroll, { capture: true, passive: true } as AddEventListenerOptions);
  view[method]("resize", listening.resize);
  document[method]("keydown", keydown as EventListener, { capture: true });
  document[method]("pointerdown", pointerdown as EventListener, { capture: true });
  if (!on && frame !== undefined) { view.cancelAnimationFrame(frame); frame = undefined; }
  attached = on ? document : undefined;
}

watch(() => [props.show, props.revision, props.resolveAnchor, props.root, layer.value] as const, async () => {
  if (attached && attached !== props.root.ownerDocument) listen(false);
  listen(props.show);
  refresh();
  // The first placement uses an estimated size; place again once the card has its real size.
  if (props.show) { await nextTick(); place(); }
}, { immediate: true });
watch([surface, () => props.boundary?.() ?? overlay?.viewport.value], ([element, viewport], _, cleanup) => {
  const Observer = props.root.ownerDocument.defaultView?.ResizeObserver;
  if (!props.show || !Observer) return;
  const observer = new Observer(entries => entries.some(entry => entry.target === viewport) ? refresh() : place());
  if (element) observer.observe(element);
  if (viewport) observer.observe(viewport);
  cleanup(() => observer.disconnect());
}, { flush: "post" });
onBeforeUnmount(() => listen(false));
</script>

<template>
  <Teleport :to="layer ?? root">
    <div v-if="visible" ref="surface" v-bind="surfaceAttributes" class="qk-editor-context-card-surface"
      :style="{ ...(layer ? { position: 'absolute' } : {}), left: `${placement!.left}px`, top: `${placement!.top}px` }" @pointerdown.stop>
      <QuireCard variant="raised" density="compact" role="dialog" :aria-label="label" class="qk-editor-context-card" :class="{ 'has-body': !!slots.body }">
        <div class="qk-editor-context-card__header">
          <div v-if="slots.leading" class="qk-editor-context-card__leading"><slot name="leading" /></div>
          <span v-if="slots.leading && slots.default" class="qk-editor-context-card__divider" aria-hidden="true" />
          <QuireToolbar v-if="slots.default" class="qk-editor-context-card__actions" :label="label" variant="plain" overflow="visible" align="start" preserve-focus>
            <slot />
          </QuireToolbar>
        </div>
        <div v-if="slots.body" class="qk-editor-context-card__body"><slot name="body" /></div>
      </QuireCard>
    </div>
  </Teleport>
</template>
