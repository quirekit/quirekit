import { computed, onBeforeUnmount, ref, watch } from "vue";
import { createClipboardWriter } from "../../components/clipboard/writer";
import type { ClipboardFeedback } from "../../components/clipboard/types";

/**
 * Share Clipboard's write lock, confirmed feedback and cleanup with command-driven controls.
 * @param source - Identity of the displayed source, independent of its possibly expensive text.
 * @returns Feedback for the active source and a guarded copy action.
 */
export function useClipboardAction(source: () => unknown) {
  const state = ref<ClipboardFeedback>("idle");
  const writer = createClipboardWriter(next => { state.value = next; });
  watch(source, writer.reset, { flush: "sync" });
  onBeforeUnmount(writer.dispose);

  return {
    copied: computed(() => state.value === "copied"),
    copying: computed(() => state.value === "copying"),
    error: computed(() => state.value === "error"),
    copy: writer.copy
  };
}
