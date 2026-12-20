<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { AiChatLayout } from "../../mount/types";
import { applyPanelWidth, measurePanel, widthSource } from "./width";

const props = defineProps<{
  /** Host-selected panel layout. */
  readonly layout: AiChatLayout;
  /** Language for the keyboard-accessible divider. */
  readonly locale: "zh-CN" | "en";
}>();
const grip = ref<HTMLElement>();
const bounds = ref({ min: 0, max: 0, now: 0 });
const dragging = ref(false);
let host: HTMLElement | undefined;
let observer: ResizeObserver | undefined;
let drag: { id: number; start: number; layout: AiChatLayout; limits: ReturnType<typeof measurePanel> } | undefined;
let frame = 0;
let measurement = 0;

/** Observe the available track even when a chat was mounted off the document. */
function refresh(): void {
  const panel = grip.value?.parentElement;
  if (drag || !panel?.clientWidth) return;
  if (!host) {
    host = panel.closest<HTMLElement>("[data-qk-chat-resize]") ?? undefined;
    if (!host) {
      // A host with its own splitter never needs our resize observation.
      if (panel.isConnected) observer?.disconnect();
      return;
    }
    observer?.observe(widthSource(host));
  }
  const limits = measurePanel(host, props.layout, panel.clientWidth);
  bounds.value = { min: limits.min, max: limits.max, now: limits.now };
  if (limits.preferred !== undefined) applyPanelWidth(host, props.layout, limits.preferred, limits);
}

/**
 * @param event - Primary press on the document-facing edge.
 */
function start(event: PointerEvent): void {
  if (!host || !grip.value || event.button !== 0 || !event.isPrimary || drag) return;
  event.preventDefault();
  event.stopPropagation();
  const limits = measurePanel(host, props.layout, grip.value.parentElement!.clientWidth);
  grip.value.focus({ preventScroll: true });
  grip.value.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, start: event.clientX, layout: props.layout, limits };
  dragging.value = true;
}

/**
 * Resolve movement from the initial edge, avoiding layout reads between pointer samples.
 * @param x - Latest pointer position in viewport coordinates.
 */
function update(x: number): void {
  if (!drag || !host) return;
  const { layout, limits, start } = drag;
  const delta = Math.round(x - start) * limits.direction;
  const next = delta ? limits.clamp(limits.now + delta) : limits.preferred;
  bounds.value.now = next ?? limits.now;
  applyPanelWidth(host, layout, next, limits);
}

/** @param event - Latest captured sample, coalesced to one write per paint. */
function move(event: PointerEvent): void {
  if (drag?.id !== event.pointerId) return;
  const view = host!.ownerDocument.defaultView!;
  view.cancelAnimationFrame(frame);
  frame = view.requestAnimationFrame(() => update(event.clientX));
}

/** @param event - Commit on release, revert on interruption or Escape. */
function finish(event?: PointerEvent): void {
  if (!drag || !host || (event && drag.id !== event.pointerId)) return;
  host.ownerDocument.defaultView!.cancelAnimationFrame(frame);
  update(event?.type === "pointerup" ? event.clientX : drag.start);
  const id = drag.id;
  drag = undefined;
  dragging.value = false;
  if (grip.value?.hasPointerCapture(id)) grip.value.releasePointerCapture(id);
}

/** Restore the responsive default for this layout only. */
function reset(): void {
  if (host) applyPanelWidth(host, props.layout, undefined, measurePanel(host, props.layout, bounds.value.now));
}

/** @param event - Physical direction keys move the divider toward the pressed arrow. */
function keydown(event: KeyboardEvent): void {
  if (!host) return;
  if (drag && event.key === "Escape") finish();
  else if (event.key === "Enter") reset();
  else if (!drag && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
    const limits = measurePanel(host, props.layout, grip.value!.parentElement!.clientWidth);
    const step = (event.shiftKey ? 40 : 10) * (event.key === "ArrowLeft" ? -1 : 1);
    const width = event.key === "Home" ? limits.min : event.key === "End" ? limits.max
      : limits.now + step * limits.direction;
    applyPanelWidth(host, props.layout, limits.clamp(width), limits);
  } else return;
  event.preventDefault();
  event.stopPropagation();
}

onMounted(() => {
  const panel = grip.value!.parentElement!;
  const view = panel.ownerDocument.defaultView;
  if (view?.ResizeObserver) {
    // Re-clamping an observed track can change its size. Publish in the
    // next frame, outside the observer's delivery cycle.
    observer = new view.ResizeObserver(() => {
      if (!measurement && !drag) measurement = view.requestAnimationFrame(() => {
        measurement = 0;
        refresh();
      });
    });
    observer.observe(panel);
  }
  refresh();
});
watch(() => props.layout, () => { finish(); refresh(); }, { flush: "post" });
onBeforeUnmount(() => {
  finish();
  observer?.disconnect();
  grip.value?.ownerDocument.defaultView?.cancelAnimationFrame(measurement);
});
</script>

<template>
  <div ref="grip" class="qk-ai-chat__resize" :data-dragging="dragging || undefined"
    :role="bounds.max ? 'separator' : undefined" :tabindex="bounds.max ? 0 : undefined" aria-orientation="vertical"
    :aria-label="locale === 'zh-CN' ? '调整助手面板宽度' : 'Resize assistant panel'"
    :title="locale === 'zh-CN' ? '拖动或按左右方向键调整宽度，双击或按回车恢复默认' : 'Drag or use arrow keys to resize. Double-click or press Enter to reset.'"
    :aria-valuemin="bounds.min" :aria-valuemax="bounds.max" :aria-valuenow="bounds.now"
    @pointerdown="start" @pointermove="move" @pointerup="finish" @pointercancel="finish" @lostpointercapture="finish"
    @dblclick.prevent.stop="reset" @keydown="keydown" />
</template>
