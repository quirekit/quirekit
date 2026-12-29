import { computed, shallowRef, watch, type CSSProperties } from "vue";
import { bindEditorOverlayPosition } from "../../controls/overlay/binding";
import { resolveEditorUIAnchoredOverlayStyle } from "../../controls/overlay/position";
import type { EditorUIOverlayPositionSources } from "./types";

/**
 * Constrains one resident product surface without querying editor state on scroll.
 * @param sources - Live semantic geometry and product ownership.
 * @returns Positioning-only styles for the consumer's single visible surface.
 */
export function useOverlayBoundaryPosition(sources: EditorUIOverlayPositionSources) {
  const resolved = shallowRef<CSSProperties | null>(null);
  let schedule = (_refresh = false): void => {};
  const style = computed(() => resolved.value
    ?? resolveEditorUIAnchoredOverlayStyle(sources.anchor(), sources.placement()));

  watch([sources.visible, sources.root, sources.host], ([visible, root, host], _previous, onCleanup) => {
    resolved.value = null;
    if (!visible || !host || !root) return;
    const binding = bindEditorOverlayPosition(sources, host, style => { resolved.value = style; });
    schedule = binding.schedule;
    onCleanup(() => {
      schedule = (): void => {};
      binding.destroy();
    });
  }, { immediate: true, flush: "post" });
  watch([sources.anchor, sources.placement], () => schedule(), { flush: "post" });
  return style;
}
