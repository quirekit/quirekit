import { ref, watch } from "vue";
import type { Ref } from "vue";
import { observePresetGalleryGrid } from "../../components/preset-gallery/geometry";

/**
 * Project public CSS grid geometry into the existing Ark selection machine.
 *
 * @param host - Stable native element containing the gallery.
 * @param layoutInputs - Reactive item count and host layout constraints.
 * @returns The current visual column count for GridCollection.
 */
export function useGalleryColumns(host: Ref<HTMLElement | undefined>, layoutInputs: () => unknown[]) {
  const columns = ref(1);
  watch([host, layoutInputs], (_, __, onCleanup) => {
    const disconnect = observePresetGalleryGrid(host.value, count => { columns.value = count; });
    if (disconnect) onCleanup(disconnect);
  }, { flush: "post" });
  return columns;
}
