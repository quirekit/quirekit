import { bindClassicEditorSelectionPopupPointerLifecycle } from "./pointer";
export { bindClassicEditorSelectionPopupPointerLifecycle } from "./pointer";
import { onBeforeUnmount, ref, watch } from "vue";
import type { Ref } from "vue";

/**
 * Owns the reactive pointer gate for one mounted selection Popup Menu.
 *
 * @param resolveRoot - Resolves the current Classic Editor product root.
 * @param settle - Receives pointerup success or pointercancel after View settles.
 * @returns Reactive flag that stays true throughout a document pointer gesture.
 */
export function useClassicEditorSelectionPopupPointerGate(
  resolveRoot: () => HTMLElement | undefined,
  settle: (completed: boolean) => void
): Readonly<Ref<boolean>> {
  const inProgress = ref(false);
  let release: (() => void) | undefined;

  watch(resolveRoot, (root) => {
    release?.();
    release = undefined;
    inProgress.value = false;
    if (root === undefined) return;
    release = bindClassicEditorSelectionPopupPointerLifecycle(
      root,
      () => {
        inProgress.value = true;
      },
      (completed) => {
        inProgress.value = false;
        settle(completed);
      }
    );
  }, { immediate: true });

  onBeforeUnmount(() => release?.());
  return inProgress;
}
