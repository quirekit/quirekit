import { nextTick, onBeforeUnmount, ref, shallowRef, watch, type Ref } from "vue";
import type { FlowchartSnapshot } from "@quirekit/flowchart";
import type { QuireKitTheme } from "@quirekit/ui";
import { renderFlowPreview } from "../../runtime/create";
import type { FlowExportRequest } from "./types";
/** @param mount - Inert measurement surface. @param request - Opening source and selection. @param range - Explicit range choice. @param theme - Opening display theme. @param signal - Optional session-close lifetime, independent of popup animations. @returns A cancellable vector snapshot, rebuilt only for a range change. */
export function useFlowExportPreview(mount: Ref<HTMLElement | undefined>, request: FlowExportRequest, range: Ref<string>, theme: QuireKitTheme, signal?: AbortSignal) {
  const snapshot = shallowRef<FlowchartSnapshot>(), url = ref(""), error = ref(""), loading = ref(false);
  let generation = 0, abort: AbortController | undefined;
  /** Invalidates the temporary renderer and releases its source-bound preview. */
  function stop(): void { generation++; abort?.abort(); snapshot.value = undefined; if (url.value) URL.revokeObjectURL(url.value); url.value = ""; }
  /** @returns Completion of one isolated projection; the live graph is never hidden or mutated. */
  async function render(): Promise<void> {
    stop(); if (signal?.aborted) return;
    const ticket = generation, controller = new AbortController(); abort = controller; error.value = ""; loading.value = true;
    try {
      await nextTick(); if (ticket !== generation || !mount.value) return;
      const result = await renderFlowPreview({ container: mount.value, document: request.document, theme }, controller.signal,
        range.value === "selection" ? request.ids : undefined);
      if (ticket !== generation) return;
      snapshot.value = result; url.value = URL.createObjectURL(new Blob([result.svg], { type: "image/svg+xml" }));
    } catch (reason) { if (ticket === generation && !controller.signal.aborted) error.value = reason instanceof Error ? reason.message : String(reason); }
    finally { if (ticket === generation) loading.value = false; }
  }
  signal?.addEventListener("abort", stop, { once: true });
  watch(range, () => { void render(); }, { immediate: true }); onBeforeUnmount(() => { signal?.removeEventListener("abort", stop); stop(); });
  return { snapshot, url, loading, error, retry: render };
}
