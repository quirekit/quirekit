import { shallowRef, watch, type Ref } from "vue";
import { createClassicBlockRail } from "@classic/runtime/block-interaction/rail";
import type { ClassicEditorShellModel } from "../../types";

/** @param model - Shell context. @param root - Product root. @returns Reactive rail and typed action handlers. */
export function useBlockRail(model: Ref<ClassicEditorShellModel>, root: Ref<HTMLElement | undefined>) {
  const rail = createClassicBlockRail(<T>(value: T) => shallowRef(value) as Ref<T>);
  watch([() => model.value.context?.editor, root], ([editor, element], _previous, cleanup) => {
    if (editor && element) cleanup(rail.mount(editor, element));
  }, { immediate: true });
  // The controller exposes structural cells. Preserve Vue's ref brand for template unwrapping.
  return rail as { [K in keyof typeof rail]: (typeof rail)[K] extends {value: infer T} ? Ref<T> : (typeof rail)[K] };
}
