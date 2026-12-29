import { nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, watch, type Ref } from "vue";
import type { QuireKitTheme } from "@quirekit/ui";
import { renderFlowTemplates } from "../../templates/previews";
import type { FlowchartTemplateId } from "../../templates/types";

/** @param container - Inert, offscreen preview mount. @param theme - Current theme getter. @param locale - Current interface and built-in content language. @returns Cancellable SVG image cache for this gallery lifetime only. */
export function useTemplatePreviews(container: Ref<HTMLElement | undefined>, theme: () => QuireKitTheme, locale: () => string) {
  const urls = shallowReactive<Partial<Record<FlowchartTemplateId, string>>>({}), loading = ref(true), error = ref("");
  let generation = 0, abort: AbortController | undefined;
  /** Invalidates pending exports and releases their graph, observers and object URLs. */
  function stop(): void {
    generation++; abort?.abort();
    for (const id of Object.keys(urls) as FlowchartTemplateId[]) { URL.revokeObjectURL(urls[id]!); delete urls[id]; }
  }
  /** @returns Completion of one bounded, serial catalog rendering pass. */
  async function render(): Promise<void> {
    stop(); const ticket = generation, controller = new AbortController(); abort = controller;
    loading.value = true; error.value = "";
    try {
      await nextTick(); if (ticket !== generation || !container.value) return;
      await renderFlowTemplates(container.value, theme(), locale(), controller.signal, (id, url) => { urls[id] = url; });
    } catch (reason) { if (ticket === generation && !controller.signal.aborted) error.value = reason instanceof Error ? reason.message : String(reason); }
    finally { if (ticket === generation) { loading.value = false; } }
  }
  onMounted(() => { void render(); });
  watch([theme, locale], () => { void render(); });
  onBeforeUnmount(stop);
  return { urls, loading, error, retry: render };
}
