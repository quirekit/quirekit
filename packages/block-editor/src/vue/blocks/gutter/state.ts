import { computed, onBeforeUnmount, onMounted, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import { createBlockRail } from "../../../ui/blocks/rail/controller";
import type { BlockRailState } from "../../../ui/blocks/rail/types";
import { blockHoverToolsSuspended } from "../../../ui/objects/ownership";

/** @param editor - Command owner. @param viewport - Scroll and clipping owner. @returns Reactive snapshots of the shared rail. */
export function useBlockRail(editor: Editor, viewport: HTMLElement) {
  const state = shallowRef<BlockRailState>();
  let rail: ReturnType<typeof createBlockRail> | undefined;
  onMounted(() => {
    rail = createBlockRail(editor, viewport, next => { state.value = next; }, () => blockHoverToolsSuspended(editor));
  });
  onBeforeUnmount(() => rail?.destroy());
  return {
    hover: computed(() => state.value?.hover ?? null),
    anchor: computed(() => state.value?.anchor ?? null),
    target: computed(() => state.value?.target ?? null),
    preview: computed(() => state.value?.preview ?? null),
    snapshot: computed(() => state.value?.snapshot ?? null),
    menu: computed({ get: () => state.value?.menu ?? null, set: () => rail?.close() }),
    open: (kind?: "block" | "insert") => rail?.open(kind),
    press: (event: PointerEvent) => rail?.press(event),
    restoreAfterEscape: (event: KeyboardEvent) => rail?.restoreAfterEscape(event)
  };
}
