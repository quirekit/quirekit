import { computed, onBeforeUnmount, shallowRef } from "vue";
import type { ClassicEditorRenderContext } from "@classic/types";
import { createClassicTextPanel } from "./session";

/** @param read - Latest mounted context. @returns Vue refs for the shared inspector session. */
export function useTextPanel(read: () => ClassicEditorRenderContext) {
  const controller = createClassicTextPanel(read().editor,() => read().locale);
  const current = shallowRef(controller.snapshot());
  onBeforeUnmount(controller.subscribe(() => { current.value = controller.snapshot(); }));
  const context = computed(() => { void current.value; return { ...read() }; });
  /** @param name - Mark. @param field - Scalar attribute. @param fallback - Missing value. @returns Field agreement. */
  function value(name: string,field?:string,fallback:unknown = null): unknown { return current.value.value(name,field,fallback); }
  return {
    ...controller, context, value, current,
    disabled:computed(() => current.value.disabled), size:computed(() => current.value.size),
    scale:computed(() => current.value.scale), position:computed(() => current.value.position),
    spacing:computed(() => current.value.spacing), effects:computed(() => current.value.effects),
    wordArt:computed(() => current.value.wordArt), themeAccents:computed(() => current.value.themeAccents),
    hidden:computed(() => current.value.hidden), characterGrid:computed(() => current.value.characterGrid)
  };
}
